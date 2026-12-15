import type { AuthSessionTokens } from '../../../../shared/contracts/api';

const STORAGE_KEY = 'lentera.auth.v1';

let cache: AuthSessionTokens | null = null;
let loaded = false;

function isValid(value: unknown): value is AuthSessionTokens {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<AuthSessionTokens>;
  return (
    typeof candidate.access_token === 'string' &&
    typeof candidate.refresh_token === 'string' &&
    typeof candidate.expires_at === 'number'
  );
}

export function getTokens(): AuthSessionTokens | null {
  if (!loaded) {
    loaded = true;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : null;
      cache = isValid(parsed) ? parsed : null;
    } catch {
      cache = null;
    }
  }
  return cache;
}

export function setTokens(tokens: AuthSessionTokens): void {
  cache = tokens;
  loaded = true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
  } catch {
    // Mode privat tanpa storage: sesi tetap hidup di memori tab ini.
  }
}

export function clearTokens(): void {
  cache = null;
  loaded = true;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // abaikan
  }
}

export function hasTokens(): boolean {
  return getTokens() !== null;
}
