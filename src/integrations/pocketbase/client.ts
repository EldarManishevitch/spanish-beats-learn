import PocketBase from 'pocketbase';

// The ONLY place in the app that constructs a PocketBase client.
// Every other module reaches PocketBase through src/data/repositories/*,
// never through this file directly (see src/data/README.md).
export const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL || 'http://127.0.0.1:8090');

// Don't auto-cancel duplicate in-flight requests across independent React
// Query hooks that happen to hit the same collection at once.
pb.autoCancellation(false);

export type AuthUser = {
  id: string;
  email: string;
  display_name?: string;
  role: 'user' | 'admin';
};

export function currentUser(): AuthUser | null {
  return pb.authStore.isValid ? (pb.authStore.record as unknown as AuthUser) : null;
}
