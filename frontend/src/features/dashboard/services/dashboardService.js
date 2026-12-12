import api from "../../../services/api";

const unwrap = (response) => response.data?.data ?? response.data;

const dashboardService = {
  async getSuperAdminDashboard() {
    const response = await api.get("/dashboard/super-admin/");
    return unwrap(response);
  },

  async getLibrarianDashboard() {
    const response = await api.get("/dashboard/librarian/");
    return unwrap(response);
  },

  async getStudentDashboard() {
    const response = await api.get("/dashboard/student/");
    return unwrap(response);
  },

  async getCirculationAnalytics(params = {}) {
    const response = await api.get("/dashboard/analytics/circulation/", {
      params,
    });
    return unwrap(response);
  },

  async getPopularBooksAnalytics(params = {}) {
    const response = await api.get("/dashboard/analytics/popular-books/", {
      params,
    });
    return unwrap(response);
  },

  async getCategoryAnalytics() {
    const response = await api.get("/dashboard/analytics/categories/");
    return unwrap(response);
  },

  async getFinesAnalytics(params = {}) {
    const response = await api.get("/dashboard/analytics/fines/", {
      params,
    });
    return unwrap(response);
  },

  async getOverdueAnalytics() {
    const response = await api.get("/dashboard/analytics/overdue/");
    return unwrap(response);
  },
};

export default dashboardService;
