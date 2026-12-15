import type { ServerResponse } from 'node:http';
import { toHttpError } from './errors.js';
import type { ApiErrorBody } from './types.js';

export function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

export function sendData<T>(res: ServerResponse, data: T, status = 200): void {
  sendJson(res, status, { data });
}

/** Format error konsisten: `{ error: { code, message, details, requestId } }`. */
export function sendError(res: ServerResponse, error: unknown, requestId: string): void {
  const normalized = toHttpError(error);
  const body: ApiErrorBody = {
    error: {
      code: normalized.code,
      message: normalized.message,
      requestId,
    },
  };
  if (normalized.details !== undefined) body.error.details = normalized.details;
  sendJson(res, normalized.status, body);
}
