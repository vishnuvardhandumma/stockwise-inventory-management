import api, { validateApiResponse } from './api.js';

export const getProducts = async ({ search = '', category = '' } = {}) => {
  const params = {};
  if (search.trim()) {
    params.search = search.trim();
  }
  if (category.trim()) {
    params.category = category.trim();
  }

  const response = await api.get('/products', { params });
  return validateApiResponse(response, 'array');
};

export const getProductById = async (id) => {
  const response = await api.get(`/products/${id}`);
  return validateApiResponse(response, 'object');
};

export const createProduct = async (productData) => {
  const response = await api.post('/products', productData);
  return validateApiResponse(response, 'object');
};

export const updateProduct = async (id, productData) => {
  const response = await api.put(`/products/${id}`, productData);
  return validateApiResponse(response, 'object');
};

export const deleteProduct = async (id) => {
  const response = await api.delete(`/products/${id}`);
  return validateApiResponse(response, 'object');
};
