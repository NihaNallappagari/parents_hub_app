import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { getUser } from "../api/auth";

const AuthContext = createContext(null);
const STORAGE_KEY = "parentshub_session";

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [token, setToken] = useState(null);
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      setRestoring(false);
      return;
    }
    const { user, token: savedToken } = JSON.parse(saved);
    getUser(savedToken)
      .then(() => {
        setCurrentUser(user);
        setToken(savedToken);
      })
      .catch(() => localStorage.removeItem(STORAGE_KEY))
      .finally(() => setRestoring(false));
  }, []);

  const login = useCallback((user, tok) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, token: tok }));
    setCurrentUser(user);
    setToken(tok);
  }, []);

  const updateCurrentUser = useCallback((patch) => {
    setCurrentUser((prev) => {
      const next = { ...prev, ...patch };
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...parsed, user: next }));
      }
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setCurrentUser(null);
    setToken(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ currentUser, token, restoring, isAuthed: !!token, login, logout, updateCurrentUser }}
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
