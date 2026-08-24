import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { pb, type AuthUser } from '@/integrations/pocketbase/client';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUpWithPassword: (email: string, password: string, displayName?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => (pb.authStore.isValid ? (pb.authStore.record as unknown as AuthUser) : null));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Subscribe before doing anything async, same reasoning as the prior
    // Supabase auth setup this replaces: avoids missing an auth event that
    // fires between mount and the first authRefresh() resolving.
    const unsubscribe = pb.authStore.onChange((_token, record) => {
      setUser(record ? (record as unknown as AuthUser) : null);
    }, true);

    (async () => {
      if (pb.authStore.isValid) {
        try {
          await pb.collection('users').authRefresh();
        } catch {
          pb.authStore.clear();
        }
      }
      setLoading(false);
    })();

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    await pb.collection('users').authWithOAuth2({ provider: 'google' });
  };

  const signInWithPassword = async (email: string, password: string) => {
    await pb.collection('users').authWithPassword(email, password);
  };

  const signUpWithPassword = async (email: string, password: string, displayName?: string) => {
    await pb.collection('users').create({
      email, password, passwordConfirm: password, display_name: displayName, role: 'user',
    });
    await signInWithPassword(email, password);
  };

  const signOut = async () => {
    pb.authStore.clear();
  };

  return (
    <AuthContext.Provider value={{ user, loading, signInWithGoogle, signInWithPassword, signUpWithPassword, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
