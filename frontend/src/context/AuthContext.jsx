import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { getMe, logout as logoutApi } from "../api/auth";
import { loadSession, saveSession, clearSession } from "../api/session";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    const saved = loadSession();
    if (!saved?.token) {
      setRestoring(false);
      return;
    }
    getMe()
      .then((user) => {
        saveSession({ ...saved, user });
        setCurrentUser(user);
      })
      .catch(() => clearSession())
      .finally(() => setRestoring(false));
  }, []);

  const login = useCallback((user, sessionToken) => {
    saveSession({ user, token: sessionToken });
    setCurrentUser(user);
  }, []);

  const updateCurrentUser = useCallback((patch) => {
    setCurrentUser((prev) => {
      const next = { ...prev, ...patch };
      const saved = loadSession();
      if (saved) saveSession({ ...saved, user: next });
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    logoutApi().catch(() => {});
    clearSession();
    setCurrentUser(null);
  }, []);

  // `token` is the logged-in user's id. Screens compare it against author ids
  // ("is this my post?"); the secret session token never leaves api/session.js.
  const token = currentUser?.id ?? null;

  return (
    <AuthContext.Provider
      value={{ currentUser, token, restoring, isAuthed: !!currentUser, login, logout, updateCurrentUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
