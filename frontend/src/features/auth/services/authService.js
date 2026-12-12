
import api from "../../../services/api";
import { tokenStorage } from "../../../utils/tokenStorage";

const authService = {
  // Login using username and password.
  async login(credentials) {
    const response = await api.post(
      "/auth/login/",
      credentials
    );

    const { access, refresh, user } = response.data;

    if (!access || !refresh || !user) {
      throw new Error("Invalid login response from server.");
    }

    tokenStorage.setTokens(access, refresh);

    return response.data;
  },

  async registerStudent(studentData) {
  const response = await api.post("/auth/register/", studentData);
  return response.data;
},

  // Get the complete profile of the authenticated user.
  async getProfile() {
    const response = await api.get("/auth/me/");

    return response.data;
  },

  // Client-side logout.
  logout() {
    tokenStorage.clearTokens();
  },
};

export default authService;
