import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { api } from "./api";
import { onNotificationReceived } from "./push";

interface Unread {
  alerts: number;
  messages: number;
  refresh: () => void;
}

const UnreadContext = createContext<Unread>({ alerts: 0, messages: 0, refresh: () => {} });

/** Unread counts for the tab badges. Refreshed when a push arrives, when the app comes back to the foreground, and every 30 s while it's open. */
export function UnreadProvider({ children }: { children: ReactNode }) {
  const [alerts, setAlerts] = useState(0);
  const [messages, setMessages] = useState(0);

  const refresh = useCallback(() => {
    api.notifications()
      .then((ns) => setAlerts(ns.filter((n) => !n.read && n.type !== "message").length))
      .catch(() => {});
    api.conversations()
      .then((cs) => setMessages(cs.reduce((sum, c) => sum + c.unread, 0)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 30_000);
    const offPush = onNotificationReceived(refresh);
    const sub = AppState.addEventListener("change", (s) => s === "active" && refresh());
    return () => {
      clearInterval(timer);
      offPush();
      sub.remove();
    };
  }, [refresh]);

  return <UnreadContext.Provider value={{ alerts, messages, refresh }}>{children}</UnreadContext.Provider>;
}

export const useUnread = () => useContext(UnreadContext);
