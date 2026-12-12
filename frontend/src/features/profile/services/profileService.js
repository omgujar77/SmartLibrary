import api from "../../../services/api";
import authService from "../../auth/services/authService";

const profileService = {
  async getMyProfile() {
    return authService.getProfile();
  },

  // Only permitted for SUPER_ADMIN via UserDetailUpdateView
  async updateSuperAdminOwnProfile(userId, payload) {
    const response = await api.patch(`/auth/users/${userId}/`, payload);
    return response.data;
  },
};

export default profileService;
