import { api } from "./client";

export const getStats = (userId, radius, coords) =>
  api.get("/stats", { user_id: userId, radius, lat: coords?.lat, lng: coords?.lng });
