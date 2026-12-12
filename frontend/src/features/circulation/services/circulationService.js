import api from "../../../services/api";

const circulationService = {
  async issueBook(payload) {
    const response = await api.post("/circulation/issue/", payload);
    return response.data;
  },

  async returnBook(loanId, payload = {}) {
    const response = await api.post(`/circulation/return/${loanId}/`, payload);
    return response.data;
  },

  async renewBook(loanId) {
    const response = await api.post(`/circulation/renew/${loanId}/`, {});
    return response.data;
  },

  async listOverdueLoans(params = {}) {
    const response = await api.get("/circulation/overdue/", { params });
    return response.data;
  },

  async getOverdueSummary() {
    const response = await api.get("/circulation/overdue/summary/");
    return response.data;
  },
};

export default circulationService;
