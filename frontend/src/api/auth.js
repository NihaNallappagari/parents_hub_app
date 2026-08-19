import { api } from "./client";

export const register = (payload) => api.post("/auth/register", payload);
export const verifyOtp = (email, code) => api.post("/auth/verify-otp", { email, code });
export const resendOtp = (email) => api.post("/auth/resend-otp", { email });
export const login = (email, password) => api.post("/auth/login", { email, password });
export const getUser = (userId) => api.get(`/users/${userId}`);
