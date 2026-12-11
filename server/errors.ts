import type { ErrorRequestHandler } from 'express';
import { z } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  const details = result.error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
  const summary = details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message)).join('; ');
  throw Object.assign(new HttpError(400, summary), { details });
}

export const idSchema = z.coerce.number().int().positive();

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  // body-parser errors (bad JSON, payload too large) carry their own 4xx status.
  const status = error instanceof HttpError ? error.status : Number(error?.status) || 500;
  if (status >= 500) console.error(error);
  const message = status >= 500 ? 'Internal server error' : error.type === 'entity.parse.failed' ? 'Request body is not valid JSON' : error.message;
  res.status(status).json({ error: { message, details: error.details } });
};
