import api from "../../../services/api";

export const NOTIFICATIONS_UPDATED_EVENT = "smartlibrary:notifications-updated";

export const emitNotificationsUpdated = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
  }
};

const notificationService = {
  async listMyNotifications(params = {}) {
    const response = await api.get("/notifications/my/", { params });
    return response.data;
  },

  async getUnreadCount() {
    const response = await api.get("/notifications/unread-count/");
    return response.data;
  },

  async markAsRead(id) {
    const response = await api.patch(`/notifications/${id}/read/`, {});
    emitNotificationsUpdated();
    return response.data;
  },

  async markAllAsRead() {
    const response = await api.post("/notifications/mark-all-read/", {});
    emitNotificationsUpdated();
    return response.data;
  },

  async getNotification(id) {
    const response = await api.get(`/notifications/${id}/`);
    return response.data;
  },

  async deleteNotification(id) {
    await api.delete(`/notifications/${id}/`);
    emitNotificationsUpdated();
  },

  async getPreferences() {
    const response = await api.get("/notifications/preferences/");
    return response.data;
  },

  async updatePreferences(payload) {
    const response = await api.patch("/notifications/preferences/", payload);
    return response.data;
  },

  async getSummary() {
    const response = await api.get("/notifications/summary/");
    return response.data;
  },
};

export default notificationService;
