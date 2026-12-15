import type { AuthEventName, AuthSessionTokens, AuthUser } from '../../../shared/contracts/api';
import { appEnv } from '../config/env';
import { authApi } from '../services/api/auth';
import { subscribeAuthEvents } from '../services/api/authEvents';
import { profileService } from '../services/profile.service';
import type { SessionState, SessionUser } from '../types/auth';
import type { ProfileRow, UserSettingsRow } from '../types/database';

type Listener = (state: SessionState) => void;

class SessionStore {
  private state: SessionState = {
    status: 'loading',
    user: null,
    recoveryMode: false,
  };

  private listeners = new Set<Listener>();
  private initPromise: Promise<void> | null = null;
  private loadPromise: Promise<void> | null = null;
  private loadPromiseUserId: string | null = null;
  private subscribed = false;

  getState(): SessionState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private setState(patch: Partial<SessionState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener(this.state);
  }

  init(): Promise<void> {
    if (!this.initPromise) this.initPromise = this.bootstrap();
    return this.initPromise;
  }

  private async bootstrap(): Promise<void> {
    if (!appEnv.isBackendConfigured) {
      this.setState({ status: 'unconfigured', user: null });
      return;
    }

    if (!this.subscribed) {
      this.subscribed = true;
      subscribeAuthEvents((event, session) => {
        // Ditunda agar tidak ada await di dalam callback event.
        window.setTimeout(() => {
          void this.handleAuthEvent(event, session);
        }, 0);
      });
    }

    try {
      // Tautan pemulihan password membawa token di hash URL.
      const recovered = await authApi.adoptRecoveryFromUrl();
      if (recovered) return;

      const user = await authApi.restore();
      await this.applyUser(user);
    } catch (error) {
      console.error('[session] bootstrap failed', error);
      this.setState({ status: 'anonymous', user: null });
    }
  }

  private async handleAuthEvent(
    event: AuthEventName,
    _session: AuthSessionTokens | null,
  ): Promise<void> {
    switch (event) {
      case 'PASSWORD_RECOVERY':
        this.setState({ recoveryMode: true });
        await this.applyUser(await this.safeFetchUser());
        break;
      case 'SIGNED_IN':
      case 'INITIAL_SESSION':
        await this.applyUser(await this.safeFetchUser());
        break;
      case 'USER_UPDATED':
        await this.refresh();
        break;
      case 'SIGNED_OUT':
        this.setState({ status: 'anonymous', user: null, recoveryMode: false });
        break;
      case 'TOKEN_REFRESHED':
        break;
      default:
        break;
    }
  }

  private async safeFetchUser(): Promise<AuthUser | null> {
    try {
      return await authApi.fetchUser();
    } catch (error) {
      console.warn('[session] gagal membaca sesi aktif', error);
      return null;
    }
  }

  private async applyUser(user: AuthUser | null): Promise<void> {
    if (!user) {
      this.setState({ status: 'anonymous', user: null });
      return;
    }

    const userId = user.id;
    if (this.state.status === 'authenticated' && this.state.user?.id === userId) return;
    if (this.loadPromise && this.loadPromiseUserId === userId) return this.loadPromise;

    const email = user.email || this.state.user?.email || '';
    this.loadPromiseUserId = userId;

    const promise = (async () => {
      try {
        const bundle = await profileService.loadSessionUser();

        if (!bundle) {
          console.error('[session] profil atau pengaturan tidak ditemukan untuk', userId);
          this.setState({ status: 'anonymous', user: null });
          return;
        }

        this.setState({ status: 'authenticated', user: { ...bundle, email } });
      } catch (error) {
        console.error('[session] gagal memuat data pemain', error);
        this.setState({ status: 'anonymous', user: null });
      }
    })();

    this.loadPromise = promise;
    try {
      await promise;
    } finally {
      if (this.loadPromise === promise) {
        this.loadPromise = null;
        this.loadPromiseUserId = null;
      }
    }
  }

  /** Membaca ulang sesi dari backend (dipakai setelah verifikasi kode). */
  async sync(): Promise<void> {
    if (!appEnv.isBackendConfigured) return;
    try {
      await this.applyUser(await authApi.fetchUser());
    } catch (error) {
      console.error('[session] sync failed', error);
    }
  }

  async refresh(): Promise<void> {
    const current = this.state.user;
    if (!current) return;

    try {
      const bundle = await profileService.loadSessionUser();
      if (bundle) this.setState({ status: 'authenticated', user: { ...bundle, email: current.email } });
    } catch (error) {
      console.error('[session] refresh failed', error);
    }
  }

  setProfile(profile: ProfileRow): void {
    if (!this.state.user) return;
    this.setState({ user: { ...this.state.user, profile } });
  }

  setSettings(settings: UserSettingsRow): void {
    if (!this.state.user) return;
    this.setState({ user: { ...this.state.user, settings } });
  }

  patchUser(user: SessionUser): void {
    this.setState({ status: 'authenticated', user });
  }

  clearRecoveryMode(): void {
    if (!this.state.recoveryMode) return;
    this.setState({ recoveryMode: false });
  }

  async signOut(): Promise<void> {
    await authApi.logout().catch((error) => console.error('[session] signOut', error));
    this.setState({ status: 'anonymous', user: null, recoveryMode: false });
  }
}

export const sessionStore = new SessionStore();
