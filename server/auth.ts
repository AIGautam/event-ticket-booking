import { Router, type RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { Db } from './db.js';
import { HttpError, parse } from './errors.js';
import { createUser, credentialsSchema, findUserById, verifyCredentials, type User } from './users.js';

declare global {
  namespace Express {
    interface Locals {
      user: User;
    }
  }
}

const loginSchema = z.object({ email: z.string().trim().toLowerCase().min(1), password: z.string().min(1) });

export function authRouter(db: Db, secret: string) {
  const router = Router();
  const session = (user: User) => ({
    token: jwt.sign({}, secret, { subject: String(user.id), expiresIn: '2h', algorithm: 'HS256' }),
    user,
  });

  router.post('/register', async (req, res) => {
    const user = await createUser(db, parse(credentialsSchema, req.body));
    res.status(201).json(session(user));
  });

  router.post('/login', async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const user = await verifyCredentials(db, email, password);
    if (!user) throw new HttpError(401, 'Invalid email or password');
    res.json(session(user));
  });

  return router;
}

/** Verifies the bearer token and reloads the user, so role changes apply immediately. */
export function requireAuth(db: Db, secret: string): RequestHandler {
  return (req, res, next) => {
    const token = /^Bearer (.+)$/i.exec(req.headers.authorization ?? '')?.[1];
    if (!token) throw new HttpError(401, 'Authentication required');
    let id: number;
    try {
      const payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
      id = Number(payload.sub);
    } catch {
      throw new HttpError(401, 'Invalid or expired token');
    }
    const user = findUserById(db, id);
    if (!user) throw new HttpError(401, 'Invalid or expired token');
    res.locals.user = user;
    next();
  };
}

export const requireAdmin: RequestHandler = (_req, res, next) => {
  if (res.locals.user.role !== 'admin') throw new HttpError(403, 'Admin access required');
  next();
};
