import type { AuthEventName, AuthSessionTokens } from '../../../../shared/contracts/api';

type Listener = (event: AuthEventName, session: AuthSessionTokens | null) => void;

const listeners = new Set<Listener>();

/** Pengganti `onAuthStateChange` Supabase; backend tetap sumber kebenaran sesi. */
export function subscribeAuthEvents(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitAuthEvent(event: AuthEventName, session: AuthSessionTokens | null): void {
  for (const listener of listeners) {
    try {
      listener(event, session);
    } catch (error) {
      console.error('[auth] listener failed', error);
    }
  }
}
