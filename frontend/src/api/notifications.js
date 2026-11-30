import { api } from "./client";

export const listNotifications = () => api.get("/notifications");
export const markRead = (notifId) => api.patch(`/notifications/${notifId}/read`);
