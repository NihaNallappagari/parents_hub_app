import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api, setAuthToken, setUnauthorizedHandler } from "./api";
import { getItem, removeItem, setItem } from "./storage";
import { registerForPush } from "./push";
import type { Me } from "./types";

const TOKEN_KEY = "parentshub.session";

interface AuthState {
  user: Me | null;
  restoring: boolean;
  signIn: (user: Me, token: string) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: Me) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [restoring, setRestoring] = useState(true);
  const pushToken = useRef<string | null>(null);

  const clearLocal = useCallback(async () => {
    setAuthToken(null);
    await removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  const startPush = useCallback(() => {
    registerForPush().then((t) => {
      pushToken.current = t;
    });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearLocal();
    });
    (async () => {
      const token = await getItem(TOKEN_KEY);
      if (token) {
        setAuthToken(token);
        try {
          setUser(await api.me());
          startPush();
        } catch {
          await clearLocal();
        }
      }
      setRestoring(false);
    })();
    return () => setUnauthorizedHandler(null);
  }, [clearLocal, startPush]);

  const signIn = useCallback(
    async (me: Me, token: string) => {
      setAuthToken(token);
      await setItem(TOKEN_KEY, token);
      setUser(me);
      startPush();
    },
    [startPush]
  );

  const signOut = useCallback(async () => {
    // Stop pushes to this phone before the session ends.
    if (pushToken.current) await api.removePushToken(pushToken.current).catch(() => {});
    await api.logout().catch(() => {});
    pushToken.current = null;
    await clearLocal();
  }, [clearLocal]);

  return (
    <AuthContext.Provider value={{ user, restoring, signIn, signOut, setUser }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** The signed-in user. Only for screens behind the auth guard. */
export function useMe(): Me {
  const { user } = useAuth();
  if (!user) throw new Error("useMe used while signed out");
  return user;
}
