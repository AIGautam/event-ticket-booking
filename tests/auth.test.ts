import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bearer, createTestContext, JWT_SECRET, type TestContext } from './helpers.js';

let ctx: TestContext;
beforeEach(() => { ctx = createTestContext(); });
afterEach(() => ctx.close());

const alice = { name: 'Alice', email: 'alice@example.com', password: 'correct-horse-1' };
const register = (body: object) => ctx.api().post('/api/auth/register').send(body);
const login = (body: object) => ctx.api().post('/api/auth/login').send(body);

describe('registration', () => {
  it('creates a regular user and returns a token without the password', async () => {
    const res = await register(alice);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: alice.email, name: 'Alice', role: 'user' });
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('stores a bcrypt hash instead of the password', async () => {
    await register(alice);
    const row = ctx.db.prepare('SELECT password_hash FROM users').get() as { password_hash: string };
    expect(row.password_hash).not.toContain(alice.password);
    expect(row.password_hash).toMatch(/^\$2[aby]\$/);
  });

  it('ignores any role sent by the client', async () => {
    const res = await register({ ...alice, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
  });

  it('rejects a duplicate email regardless of case', async () => {
    await register(alice);
    const res = await register({ ...alice, email: 'ALICE@example.com' });
    expect(res.status).toBe(409);
  });

  it.each([
    ['missing name', { email: alice.email, password: alice.password }],
    ['bad email', { ...alice, email: 'nope' }],
    ['short password', { ...alice, password: 'short' }],
    ['password longer than bcrypt can hash', { ...alice, password: 'x'.repeat(73) }],
  ])('rejects %s with 400', async (_label, body) => {
    const res = await register(body);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toEqual(expect.any(String));
  });

  it('rejects malformed JSON with 400', async () => {
    const res = await ctx.api().post('/api/auth/register').set('Content-Type', 'application/json').send('{');
    expect(res.status).toBe(400);
  });
});

describe('login', () => {
  beforeEach(async () => { await register(alice); });

  it('returns a signed JWT for correct credentials', async () => {
    const res = await login({ email: alice.email, password: alice.password });
    expect(res.status).toBe(200);
    const payload = jwt.verify(res.body.token, JWT_SECRET) as jwt.JwtPayload;
    expect(payload.sub).toBe(String(res.body.user.id));
    expect(payload.exp).toBeGreaterThan(payload.iat!);
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    const wrong = await login({ email: alice.email, password: 'wrong-password' });
    const unknown = await login({ email: 'bob@example.com', password: alice.password });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });
});

describe('protected endpoints', () => {
  it.each([
    ['get', '/api/events'],
    ['get', '/api/events/search'],
    ['post', '/api/events'],
    ['put', '/api/events/1'],
    ['delete', '/api/events/1'],
    ['post', '/api/events/1/book'],
    ['post', '/api/events/1/add-seats'],
    ['get', '/api/bookings/me'],
    ['post', '/api/bookings/1/cancel'],
  ] as const)('%s %s requires a token', async (method, url) => {
    const res = await ctx.api()[method](url);
    expect(res.status).toBe(401);
  });

  it('rejects a token signed with another secret', async () => {
    const token = jwt.sign({}, 'some-other-secret-some-other-secret', { subject: '1' });
    const res = await ctx.api().get('/api/events').set(bearer(token));
    expect(res.status).toBe(401);
  });

  it('rejects an expired token', async () => {
    const token = jwt.sign({ exp: Math.floor(Date.now() / 1000) - 60 }, JWT_SECRET, { subject: '1' });
    const res = await ctx.api().get('/api/events').set(bearer(token));
    expect(res.status).toBe(401);
  });
});
