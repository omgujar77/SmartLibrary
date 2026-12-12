
const ACCESS_TOKEN_KEY = "slms_access_token";
const REFRESH_TOKEN_KEY = "slms_refresh_token";

export const tokenStorage = {
  // Save both tokens after login or refresh.
  setTokens(access, refresh) {
    if (access) {
      localStorage.setItem(ACCESS_TOKEN_KEY, access);
    }

    if (refresh) {
      localStorage.setItem(REFRESH_TOKEN_KEY, refresh);
    }
  },

  // Get the current access token.
  getAccessToken() {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  },

  // Get the current refresh token.
  getRefreshToken() {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  },

  // Remove tokens during logout or session expiration.
  clearTokens() {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  },

  // Check whether an access token exists.
  hasAccessToken() {
    return Boolean(this.getAccessToken());
  },
};
