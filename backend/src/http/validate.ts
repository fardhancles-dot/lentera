import { HttpError } from './errors.js';
import type { ParamSpec } from './types.js';

function readRaw(source: Record<string, unknown> | URLSearchParams, key: string): unknown {
  if (source instanceof URLSearchParams) {
    const all = source.getAll(key);
    if (all.length === 0) return undefined;
    return all.length === 1 ? all[0] : all;
  }
  return source[key];
}

function coerce(spec: ParamSpec, raw: unknown): unknown {
  switch (spec.type) {
    case 'string': {
      if (typeof raw !== 'string') throw new HttpError(422, 'invalid_type', `${spec.key} harus berupa teks.`);
      const value = raw.trim();
      if (spec.min !== undefined && value.length < spec.min) {
        throw new HttpError(422, 'invalid_value', `${spec.key} minimal ${spec.min} karakter.`);
      }
      if (spec.max !== undefined && value.length > spec.max) {
        throw new HttpError(422, 'invalid_value', `${spec.key} maksimal ${spec.max} karakter.`);
      }
      return value;
    }
    case 'number':
    case 'integer': {
      const value = typeof raw === 'number' ? raw : Number(String(raw).trim());
      if (!Number.isFinite(value)) {
        throw new HttpError(422, 'invalid_type', `${spec.key} harus berupa angka.`);
      }
      if (spec.type === 'integer' && !Number.isInteger(value)) {
        throw new HttpError(422, 'invalid_type', `${spec.key} harus berupa bilangan bulat.`);
      }
      if (spec.min !== undefined && value < spec.min) {
        throw new HttpError(422, 'invalid_value', `${spec.key} minimal ${spec.min}.`);
      }
      if (spec.max !== undefined && value > spec.max) {
        throw new HttpError(422, 'invalid_value', `${spec.key} maksimal ${spec.max}.`);
      }
      return value;
    }
    case 'boolean': {
      if (typeof raw === 'boolean') return raw;
      const text = String(raw).trim().toLowerCase();
      if (['1', 'true', 'yes', 'ya'].includes(text)) return true;
      if (['0', 'false', 'no', 'tidak'].includes(text)) return false;
      throw new HttpError(422, 'invalid_type', `${spec.key} harus berupa boolean.`);
    }
    case 'string[]': {
      const values = Array.isArray(raw) ? raw : String(raw).split(',');
      const cleaned = values.map((value) => String(value).trim()).filter(Boolean);
      if (cleaned.length === 0) {
        throw new HttpError(422, 'invalid_value', `${spec.key} tidak boleh kosong.`);
      }
      return cleaned;
    }
    case 'json': {
      if (typeof raw === 'string') {
        try {
          return JSON.parse(raw) as unknown;
        } catch {
          throw new HttpError(422, 'invalid_json', `${spec.key} bukan JSON yang valid.`);
        }
      }
      if (raw === null || raw === undefined) {
        throw new HttpError(422, 'invalid_type', `${spec.key} wajib diisi.`);
      }
      return raw;
    }
    default:
      return raw;
  }
}

export interface ValidateInput {
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
}

/**
 * Memvalidasi dan menormalkan input route. Nilai dikembalikan dengan kunci
 * `as` (atau `key`) sehingga bisa diteruskan langsung sebagai argumen RPC.
 */
export function validateInput(specs: readonly ParamSpec[], input: ValidateInput): Record<string, unknown> {
  const body =
    typeof input.body === 'object' && input.body !== null && !Array.isArray(input.body)
      ? (input.body as Record<string, unknown>)
      : {};

  const result: Record<string, unknown> = {};

  for (const spec of specs) {
    const target = spec.as ?? spec.key;
    const source =
      spec.from === 'path' ? input.params : spec.from === 'query' ? input.query : body;
    const raw = readRaw(source, spec.key);

    if (raw === undefined || raw === null || raw === '') {
      if (spec.default !== undefined) {
        result[target] = spec.default;
        continue;
      }
      if (spec.required === false) {
        result[target] = null;
        continue;
      }
      throw new HttpError(422, 'missing_field', `${spec.key} wajib diisi.`);
    }

    result[target] = coerce(spec, raw);
  }

  return result;
}
