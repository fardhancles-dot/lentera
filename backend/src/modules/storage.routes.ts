import type { IncomingMessage } from 'node:http';
import { HttpError } from '../http/errors.js';
import { plainRoute } from '../http/route.js';
import type { RouteSpec } from '../http/types.js';

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

async function readRawBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
    total += buffer.byteLength;
    if (total > MAX_UPLOAD_BYTES) {
      throw new HttpError(413, 'payload_too_large', 'Ukuran file maksimal 25 MB.');
    }
    chunks.push(buffer);
  }

  if (total === 0) throw new HttpError(422, 'empty_file', 'File yang diunggah kosong.');
  return Buffer.concat(chunks);
}

/**
 * Upload file lewat API. Bucket dan path divalidasi backend, lalu file
 * diunggah memakai JWT pemanggil sehingga policy Storage tetap berlaku.
 */
export const storageRoutes: RouteSpec[] = [
  plainRoute({
    method: 'POST',
    path: '/storage/:bucket',
    summary: 'Unggah objek ke bucket penyimpanan',
    tag: 'Storage',
    params: [
      { from: 'path', key: 'bucket', type: 'string', min: 1, max: 40 },
      { from: 'query', key: 'path', type: 'string', min: 1, max: 512 },
      { from: 'query', key: 'upsert', type: 'boolean', required: false, default: false },
    ],
    async handler(ctx, input) {
      const headerPath = String(ctx.req.headers['x-object-path'] ?? '').trim();
      const path = headerPath || String(input.path);
      const contentType = String(ctx.req.headers['content-type'] ?? '').split(';')[0]?.trim() ?? '';

      if (!contentType || contentType === 'application/json') {
        throw new HttpError(415, 'unsupported_media_type', 'Content-Type file wajib diisi.');
      }

      const body = await readRawBody(ctx.req);

      return ctx.storage.upload({
        bucket: String(input.bucket),
        path,
        body,
        contentType,
        upsert: input.upsert === true,
      });
    },
  }),

  plainRoute({
    method: 'DELETE',
    path: '/storage/:bucket',
    summary: 'Hapus satu atau beberapa objek penyimpanan',
    tag: 'Storage',
    params: [
      { from: 'path', key: 'bucket', type: 'string', min: 1, max: 40 },
      { from: 'query', key: 'path', type: 'string[]' },
    ],
    async handler(ctx, input) {
      await ctx.storage.remove(String(input.bucket), input.path as string[]);
      return { ok: true };
    },
  }),
];
