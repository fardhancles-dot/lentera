/**
 * Kesalahan HTTP dengan kode mesin yang stabil. Kode PostgreSQL/Supabase
 * (mis. `23505`, `42501`) diteruskan apa adanya agar aturan bisnis di
 * frontend yang sudah ada tetap bekerja setelah pemisahan.
 */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface SupabaseLikeError {
  message?: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
}

const STATUS_BY_CODE: Record<string, number> = {
  '23505': 409,
  '23503': 409,
  '23502': 422,
  '22P02': 422,
  '42501': 403,
  '28000': 401,
  'PGRST301': 401,
  'PGRST302': 401,
  P0001: 400,
  P0002: 404,
  P0003: 403,
};

/** Menerjemahkan error PostgREST/GoTrue/Supabase menjadi HttpError. */
export function toHttpError(error: unknown, fallbackMessage = 'Permintaan gagal diproses.'): HttpError {
  if (error instanceof HttpError) return error;

  if (typeof error === 'object' && error !== null) {
    const candidate = error as SupabaseLikeError & { status?: number; name?: string };
    const code = candidate.code ?? '';
    const message = (candidate.message ?? '').trim();
    const status =
      STATUS_BY_CODE[code] ??
      (typeof candidate.status === 'number' && candidate.status >= 400 ? candidate.status : 500);

    if (status === 500 && /fetch failed|ECONNREFUSED|ENOTFOUND|network/i.test(message)) {
      return new HttpError(502, 'upstream_unavailable', 'Layanan database tidak dapat dihubungi.');
    }

    return new HttpError(
      status,
      code || (status === 500 ? 'internal_error' : 'request_failed'),
      message || fallbackMessage,
      candidate.details ?? candidate.hint ?? undefined,
    );
  }

  if (typeof error === 'string' && error.trim()) {
    return new HttpError(500, 'internal_error', error.trim());
  }

  return new HttpError(500, 'internal_error', fallbackMessage);
}
