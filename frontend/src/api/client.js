// In local dev this stays "/api" and Vite's dev-server proxy (vite.config.js)
// forwards it to the backend. In production there's no such proxy, so the
// build needs VITE_API_BASE_URL pointing at the deployed backend's full URL.
import { loadSession } from "./session";

const BASE = import.meta.env.VITE_API_BASE_URL || "/api";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request(path, { method = "GET", body, params } = {}) {
  let url = `${BASE}${path}`;
  if (params) {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null)
    ).toString();
    if (qs) url += `?${qs}`;
  }
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = loadSession()?.token;
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.detail || "Something went wrong. Please try again.", res.status);
  }
  return data;
}

export const api = {
  get: (path, params) => request(path, { params }),
  post: (path, body = {}, params) => request(path, { method: "POST", body, params }),
  patch: (path, body = {}, params) => request(path, { method: "PATCH", body, params }),
  delete: (path, params, body) => request(path, { method: "DELETE", params, body }),
};
