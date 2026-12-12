import api from "../../../services/api";

const reservationService = {
  async listReservations(params = {}) {
    const response = await api.get("/reservations/", { params });
    return response.data;
  },

  async createReservation(payload) {
    const response = await api.post("/reservations/", payload);
    return response.data;
  },

  async listMyReservations(params = {}) {
    const response = await api.get("/reservations/my/", { params });
    return response.data;
  },

  async getReservationSummary() {
    const response = await api.get("/reservations/summary/");
    return response.data;
  },

  async getReservation(id) {
    const response = await api.get(`/reservations/${id}/`);
    return response.data;
  },

  async cancelReservation(id) {
    const response = await api.post(`/reservations/${id}/cancel/`, {});
    return response.data;
  },
};

export default reservationService;
