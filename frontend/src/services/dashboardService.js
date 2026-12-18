import api, { validateApiResponse } from './api.js';

/**
 * Retrieve aggregated dashboard statistics across active products and sales.
 * GET /api/dashboard/stats
 */
export const getDashboardStats = async () => {
  const response = await api.get('/dashboard/stats');
  return validateApiResponse(response, 'object');
};

/**
 * Retrieve active products whose quantity is at or below minStockLevel, lowest stock first.
 * GET /api/dashboard/low-stock
 */
export const getLowStockProducts = async () => {
  const response = await api.get('/dashboard/low-stock');
  return validateApiResponse(response, 'array');
};

/**
 * Retrieve the latest N inventory movement records sorted newest first.
 * GET /api/dashboard/recent-activity
 */
export const getRecentActivity = async () => {
  const response = await api.get('/dashboard/recent-activity');
  return validateApiResponse(response, 'array');
};
