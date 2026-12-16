import axios from "axios";
import { getActiveLanguage } from "../i18n";
import { storage } from "../utils/storage";

export const SESSION_EXPIRED_KEY = "lokakavling.sessionExpired";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = storage.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers["Accept-Language"] = getActiveLanguage();
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const hadToken = !!storage.getToken();
      const previousRole = storage.getUser()?.role ?? "INTERNAL";
      if (hadToken) {
        try {
          sessionStorage.setItem(SESSION_EXPIRED_KEY, previousRole);
        } catch {
          // Ignore sessionStorage errors in restricted modes
        }
      }
      storage.clearAuth();
      window.dispatchEvent(
        new CustomEvent("auth-unauthorized", { detail: { role: previousRole, hadToken } }),
      );
    }
    return Promise.reject(error);
  },
);

export default api;
