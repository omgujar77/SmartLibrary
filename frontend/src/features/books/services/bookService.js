import api from "../../../services/api";

export const extractApiError = (error, fallback = "An unexpected error occurred.") => {
  const data = error?.response?.data;
  if (!data) {
    return error?.message || fallback;
  }
  if (typeof data.detail === "string") return data.detail;
  if (typeof data.message === "string") return data.message;
  if (Array.isArray(data.non_field_errors) && data.non_field_errors.length) {
    return data.non_field_errors[0];
  }
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const val = data[firstKey];
    if (Array.isArray(val) && val.length) return `${firstKey}: ${val[0]}`;
    if (typeof val === "string") return `${firstKey}: ${val}`;
  }
  return fallback;
};

const bookService = {
  // Books
  async listBooks(params = {}) {
    const response = await api.get("/books/books/", { params });
    return response.data;
  },

  async getBook(id) {
    const response = await api.get(`/books/books/${id}/`);
    return response.data;
  },

  async createBook(payload) {
    const response = await api.post("/books/books/", payload);
    return response.data;
  },

  async updateBook(id, payload) {
    const response = await api.patch(`/books/books/${id}/`, payload);
    return response.data;
  },

  async deleteBook(id) {
    await api.delete(`/books/books/${id}/`);
  },

  // Book Cover (Cloudinary)
  async uploadBookCover(bookId, file) {
    const formData = new FormData();
    formData.append("cover", file);
    const response = await api.post(`/books/${bookId}/cover/`, formData);
    return response.data;
  },

  async replaceBookCover(bookId, file) {
    const formData = new FormData();
    formData.append("cover", file);
    const response = await api.put(`/books/${bookId}/cover/`, formData);
    return response.data;
  },

  async deleteBookCover(bookId) {
    const response = await api.delete(`/books/${bookId}/cover/`);
    return response.data;
  },

  // Book Copies
  async listCopies(params = {}) {
    const response = await api.get("/books/copies/", { params });
    return response.data;
  },

  async getCopy(id) {
    const response = await api.get(`/books/copies/${id}/`);
    return response.data;
  },

  async createCopy(payload) {
    const response = await api.post("/books/copies/", payload);
    return response.data;
  },

  async updateCopy(id, payload) {
    const response = await api.patch(`/books/copies/${id}/`, payload);
    return response.data;
  },

  async deleteCopy(id) {
    await api.delete(`/books/copies/${id}/`);
  },

  async updateCopyStatus(id, status) {
    const response = await api.patch(`/books/copies/${id}/status/`, { status });
    return response.data;
  },

  async updateCopyActivation(id, isActive) {
    const response = await api.patch(`/books/copies/${id}/activation/`, {
      is_active: isActive,
    });
    return response.data;
  },
};

export default bookService;
