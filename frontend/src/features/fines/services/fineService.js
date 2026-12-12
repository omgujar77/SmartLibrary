import api from "../../../services/api";

const fineService = {
  async listFines(params = {}) {
    const response = await api.get("/fines/", { params });
    return response.data;
  },

  async getMyFines() {
    const response = await api.get("/fines/my/");
    return response.data;
  },

  async getFineSummary() {
    const response = await api.get("/fines/summary/");
    return response.data;
  },

  async getFine(id) {
    const response = await api.get(`/fines/${id}/`);
    return response.data;
  },

  async getFinePayments(id) {
    const response = await api.get(`/fines/${id}/payments/`);
    return response.data;
  },

  async recordFinePayment(id, payload) {
    const response = await api.post(`/fines/${id}/payments/`, payload);
    return response.data;
  },

  async waiveFine(id, reason) {
    const response = await api.post(`/fines/${id}/waive/`, { reason });
    return response.data;
  },
};

export default fineService;
