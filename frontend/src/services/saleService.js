import api, { validateApiResponse, validatePaginatedResponse } from './api.js';

/**
 * Create a sale from cart items.
 * POST /api/sales
 */
export const createSale = async (items) => {
  const payloadItems = Array.isArray(items)
    ? items.map((item) => ({ product: item.product, quantity: item.quantity }))
    : [];

  const response = await api.post('/sales', { items: payloadItems });
  return validateApiResponse(response, 'object');
};

/**
 * Get sales history sorted newest first with optional pagination.
 * GET /api/sales
 */
export const getSales = async (page = 1, limit = 10) => {
  const response = await api.get('/sales', { params: { page, limit } });
  return validatePaginatedResponse(response, 'sales');
};
