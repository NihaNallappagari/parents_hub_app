import { api } from "./client";

export const getStats = (radius, coords) =>
  api.get("/stats", { radius, lat: coords?.lat, lng: coords?.lng });
