import api from "../../../services/api";
import authService from "../../auth/services/authService";

const userService = {
  async listUsers(params = {}) {
    const response = await api.get("/auth/users/", { params });
    return response.data;
  },

  async getUser(id) {
    const response = await api.get(`/auth/users/${id}/`);
    return response.data;
  },

  async updateUser(id, payload) {
    const response = await api.patch(`/auth/users/${id}/`, payload);
    return response.data;
  },

  async createStudent(payload) {
    return authService.registerStudent(payload);
  },

  async createLibrarian(payload) {
    const response = await api.post("/auth/librarians/", payload);
    return response.data;
  },

  async deactivateUser(id) {
    const response = await api.post(`/auth/users/${id}/deactivate/`);
    return response.data;
  },

  async reactivateUser(id) {
    const response = await api.post(`/auth/users/${id}/reactivate/`);
    return response.data;
  },

  async deleteUser(id) {
    const response = await api.delete(`/auth/users/${id}/`);
    return response.data;
  },
};

export default userService;
