import { backendEnv } from '../config/env.js';
import type { ParamSpec, RouteSpec } from '../http/types.js';

const TYPE_MAP: Record<ParamSpec['type'], string> = {
  string: 'string',
  number: 'number',
  integer: 'integer',
  boolean: 'boolean',
  json: 'object',
  'string[]': 'array',
};

function toOpenApiPath(path: string): string {
  return path.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
}

function paramSchema(spec: ParamSpec): Record<string, unknown> {
  const schema: Record<string, unknown> = { type: TYPE_MAP[spec.type] };
  if (spec.type === 'string[]') schema.items = { type: 'string' };
  if (spec.min !== undefined) schema.minimum = spec.min;
  if (spec.max !== undefined) schema.maximum = spec.max;
  if (spec.default !== undefined) schema.default = spec.default;
  return schema;
}

/**
 * Spesifikasi dibangun dari registry route, sehingga dokumentasi tidak pernah
 * menyimpang dari implementasi. `x-postgres-rpc` mencatat fungsi database yang
 * menjalankan operasi tersebut.
 */
export function buildOpenApi(routes: readonly RouteSpec[], basePath: string): Record<string, unknown> {
  const paths: Record<string, Record<string, unknown>> = {};
  const tags = new Set<string>();

  for (const route of routes) {
    tags.add(route.tag);
    const openApiPath = toOpenApiPath(route.path);
    const entry = (paths[openApiPath] ??= {});
    const specs = route.params ?? [];

    const parameters = specs
      .filter((spec) => spec.from !== 'body')
      .map((spec) => ({
        name: spec.key,
        in: spec.from,
        required: spec.from === 'path' ? true : spec.required !== false,
        schema: paramSchema(spec),
      }));

    const bodySpecs = specs.filter((spec) => spec.from === 'body');
    const operation: Record<string, unknown> = {
      summary: route.summary,
      tags: [route.tag],
      security: route.auth === 'user' ? [{ bearerAuth: [] }] : [],
      parameters,
      responses: {
        '200': {
          description: 'Berhasil',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { data: { description: 'Payload respons' } },
                required: ['data'],
              },
            },
          },
        },
        '4XX': {
          description: 'Kesalahan',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  error: {
                    type: 'object',
                    properties: {
                      code: { type: 'string' },
                      message: { type: 'string' },
                      requestId: { type: 'string' },
                    },
                    required: ['code', 'message'],
                  },
                },
                required: ['error'],
              },
            },
          },
        },
      },
    };

    if (bodySpecs.length > 0) {
      const properties: Record<string, unknown> = {};
      const required: string[] = [];
      for (const spec of bodySpecs) {
        properties[spec.key] = paramSchema(spec);
        if (spec.required !== false) required.push(spec.key);
      }
      operation.requestBody = {
        required: required.length > 0,
        content: {
          'application/json': {
            schema: { type: 'object', properties, required },
          },
          'application/octet-stream': {
            schema: { type: 'string', format: 'binary' },
          },
        },
      };
    }

    if (route.rpc) operation['x-postgres-rpc'] = route.rpc;
    entry[route.method.toLowerCase()] = operation;
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'Lentera API',
      version: '1.0.0',
      description:
        'API backend Lentera. Seluruh akses database, autentikasi, validasi, dan storage melewati lapisan ini, sehingga frontend apa pun dapat memakai API yang sama.\n\n' +
        'Autentikasi: kirim `Authorization: Bearer <access_token>` yang diperoleh dari `POST /auth/login`. ' +
        'Token diverifikasi backend lalu diteruskan ke PostgreSQL, sehingga RLS dan RPC security-definer tetap menjadi penegak aturan bisnis.',
    },
    servers: [{ url: basePath, description: `Backend ${backendEnv.nodeEnv}` }],
    tags: [...tags].sort().map((name) => ({ name })),
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
    paths,
  };
}
