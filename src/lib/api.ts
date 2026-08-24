import { pb } from '@/integrations/pocketbase/client';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8787';

/** Thin fetch wrapper for the server/ backend service — attaches the current PocketBase auth token and throws on non-2xx. */
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: opts.method ?? (opts.body ? 'POST' : 'GET'),
    headers: {
      'content-type': 'application/json',
      ...(pb.authStore.token ? { authorization: `Bearer ${pb.authStore.token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error ?? `Request to ${path} failed (${res.status})`);
  }
  return res.json();
}
