
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import authService from "../features/auth/services/authService";
import { tokenStorage } from "../utils/tokenStorage";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Load the complete profile from Django.
  const loadUser = useCallback(async () => {
    const profile = await authService.getProfile();

    setUser(profile);
    setIsAuthenticated(true);

    return profile;
  }, []);

  // Restore the session when the application starts.
  useEffect(() => {
    const initializeAuth = async () => {
      if (!tokenStorage.getAccessToken()) {
        tokenStorage.clearTokens();
        setIsLoading(false);
        return;
      }

      try {
        await loadUser();
      } catch {
        tokenStorage.clearTokens();
        setUser(null);
        setIsAuthenticated(false);
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();

    const handleSessionExpired = () => {
      tokenStorage.clearTokens();
      setUser(null);
      setIsAuthenticated(false);
    };

    window.addEventListener("auth:session-expired", handleSessionExpired);
    return () => {
      window.removeEventListener("auth:session-expired", handleSessionExpired);
    };
  }, [loadUser]);

  // Login using the authentication service.
  const login = useCallback(async (credentials) => {
    try {
      const response = await authService.login(credentials);

      // The backend already returns basic user information.
      setUser(response.user);
      setIsAuthenticated(true);

      // Fetch the complete student/librarian profile.
      await loadUser();

      return response.user;
    } catch (error) {
      tokenStorage.clearTokens();
      setUser(null);
      setIsAuthenticated(false);

      throw error;
    }
  }, [loadUser]);

  // Logout from the frontend.
  const logout = useCallback(() => {
    authService.logout();

    setUser(null);
    setIsAuthenticated(false);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated,
      isLoading,
      login,
      logout,
      loadUser,
    }),
    [user, isAuthenticated, isLoading, login, logout, loadUser]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// Reusable authentication hook.
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside an AuthProvider."
    );
  }

  return context;
};
