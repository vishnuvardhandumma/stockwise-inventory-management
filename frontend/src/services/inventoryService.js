import api, { validateApiResponse, validatePaginatedResponse } from './api.js';

export const stockIn = async (productId, quantity, reason = '') => {
  const payload = {
    productId,
    quantity,
  };

  if (typeof reason === 'string' && reason.trim()) {
    payload.reason = reason.trim();
  }

  const response = await api.post('/inventory/stock-in', payload);
  return validateApiResponse(response, 'object');
};

export const adjustStock = async (productId, newQuantity, reason) => {
  const response = await api.post('/inventory/adjustment', {
    productId,
    newQuantity,
    reason: typeof reason === 'string' ? reason.trim() : '',
  });
  return validateApiResponse(response, 'object');
};

export const getInventoryHistory = async (page = 1, limit = 10, filters = {}) => {
  const params = { page, limit };

  if (filters.productId && String(filters.productId).trim()) {
    params.productId = String(filters.productId).trim();
  }

  if (filters.movementType && String(filters.movementType).trim()) {
    params.movementType = String(filters.movementType).trim();
  }

  const response = await api.get('/inventory/history', { params });
  return validatePaginatedResponse(response, 'movements');
};
