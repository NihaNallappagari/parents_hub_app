import { api } from "./client";

export const sendMessage = (toId, content) => api.post("/messages", { to_id: toId, content });

export const getThread = (otherId) => api.get(`/messages/${otherId}`);
