import { api } from "./client";

export const sendMessage = (fromId, toId, content) =>
  api.post("/messages", { from_id: fromId, to_id: toId, content });

export const getThread = (userId, otherId) => api.get(`/messages/${userId}/${otherId}`);
