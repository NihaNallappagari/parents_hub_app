// The logged-in session lives in localStorage so it survives reloads. The API
// client reads the token from here for every request's Authorization header.
export const STORAGE_KEY = "parentshub_session";

export function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
}
