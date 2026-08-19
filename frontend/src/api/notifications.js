import { api } from "./client";

export const listNotifications = (userId) => api.get(`/notifications/${userId}`);
export const markRead = (notifId) => api.patch(`/notifications/${notifId}/read`);
