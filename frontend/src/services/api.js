
import axios from "axios";
import { tokenStorage } from "../utils/tokenStorage";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

if (!API_BASE_URL) {
  throw new Error(
    "VITE_API_BASE_URL is missing. Check your frontend .env file."
  );
}

const API_ROOT = `${API_BASE_URL.replace(/\/+$/, "")}/api`;

const api = axios.create({
  baseURL: API_ROOT,
  timeout: 45000,
  headers: {
    Accept: "application/json",
  },
});

// Attach the access token before sending requests.
api.interceptors.request.use(
  (config) => {
    const accessToken = tokenStorage.getAccessToken();

    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Shared refresh request prevents multiple simultaneous refresh calls.
let refreshPromise = null;

// Handle expired access tokens.
api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const originalRequest = error.config;

    if (!originalRequest || error.response?.status !== 401) {
      return Promise.reject(error);
    }

    // Never attempt refresh for login or refresh requests themselves.
    const requestUrl = originalRequest.url || "";

    if (
      requestUrl.includes("/auth/login/") ||
      requestUrl.includes("/auth/refresh/")
    ) {
      return Promise.reject(error);
    }

    // Do not retry the same request repeatedly.
    if (originalRequest._retry) {
      tokenStorage.clearTokens();
      window.dispatchEvent(new Event("auth:session-expired"));
      return Promise.reject(error);
    }

    const refreshToken = tokenStorage.getRefreshToken();

    if (!refreshToken) {
      tokenStorage.clearTokens();
      window.dispatchEvent(new Event("auth:session-expired"));
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = axios
          .post(
            `${API_ROOT}/auth/refresh/`,
            { refresh: refreshToken },
            {
              timeout: 15000,
              headers: {
                Accept: "application/json",
              },
            }
          )
          .then((response) => {
            const { access, refresh } = response.data;

            if (!access) {
              throw new Error("Refresh response did not contain an access token.");
            }

            // Rotation is enabled in our Django settings.
            // Save the new refresh token when Django returns one.
            tokenStorage.setTokens(access, refresh || refreshToken);

            return access;
          });
      }

      const newAccessToken = await refreshPromise;

      originalRequest.headers.Authorization =
        `Bearer ${newAccessToken}`;

      return api(originalRequest);

    } catch (refreshError) {
      tokenStorage.clearTokens();
      window.dispatchEvent(new Event("auth:session-expired"));
      return Promise.reject(refreshError);

    } finally {
      refreshPromise = null;
    }
  }
);

export default api;
