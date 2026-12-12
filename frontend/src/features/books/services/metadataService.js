import api from "../../../services/api";

const createCrudService = (basePath) => ({
  async list(params = {}) {
    const response = await api.get(basePath, { params });
    return response.data;
  },

  async get(id) {
    const response = await api.get(`${basePath}${id}/`);
    return response.data;
  },

  async create(payload) {
    const response = await api.post(basePath, payload);
    return response.data;
  },

  async update(id, payload) {
    const response = await api.patch(`${basePath}${id}/`, payload);
    return response.data;
  },

  async remove(id) {
    await api.delete(`${basePath}${id}/`);
  },
});

export const categoryService = createCrudService("/books/categories/");
export const authorService = createCrudService("/books/authors/");
export const publisherService = createCrudService("/books/publishers/");
