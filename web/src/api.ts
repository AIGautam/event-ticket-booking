export interface User { id: number; name: string; email: string; role: 'user' | 'admin' }
export interface Session { token: string; user: User }

export interface EventItem {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  priceMinor: number;
  availableSeats: number;
}

export interface Booking {
  id: number;
  tickets: number;
  unitPriceMinor: number;
  totalPriceMinor: number;
  status: 'confirmed' | 'cancelled';
  bookedAt: string;
  event: { code: string; name: string; venue: string; category: string; startsAt: string; deleted: boolean };
}

const STORAGE_KEY = 'stagedoor.session';
let session: Session | null = null;
let onExpired = () => {};

export function loadSession(): Session | null {
  try {
    session = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    session = null;
  }
  return session;
}

export function saveSession(next: Session | null) {
  session = next;
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable; the session then lasts until the tab closes.
  }
}

export const setExpiryHandler = (handler: () => void) => { onExpired = handler; };

export async function api<T = void>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (session) headers.Authorization = `Bearer ${session.token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error('Cannot reach the server. Is it running?');
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && session) onExpired();
    throw new Error(data?.error?.message ?? `Request failed (${response.status})`);
  }
  return data as T;
}
