import axios from 'axios';

const DEFAULT_API_BASE_URL = 'http://localhost:5000/api';

const rawBaseUrl = import.meta.env?.VITE_API_BASE_URL || DEFAULT_API_BASE_URL;
const normalizedBaseUrl = rawBaseUrl.replace(/\/+$/, '');

const api = axios.create({
  baseURL: normalizedBaseUrl,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const serverMessage = error.response?.data?.message;
    const status = error.response?.status;

    let message =
      'Unable to reach the StockWise server. Verify the backend is running on port 5000 and allows this origin via CORS.';
    if (serverMessage) {
      message = serverMessage;
    } else if (error.code === 'ECONNABORTED') {
      message = 'Request timed out while waiting for the server.';
    } else if (error.message && error.response) {
      message = error.message;
    }

    const normalizedError = new Error(message);
    normalizedError.status = status;
    normalizedError.data = error.response?.data;
    return Promise.reject(normalizedError);
  }
);

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const describeType = (value) => {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
};

/**
 * Validate that an Axios response matches the StockWise backend contract:
 *   { success: true, message: string, data: <array | object> }
 */
export const validateApiResponse = (response, expectedType) => {
  const body = response?.data;

  if (!isPlainObject(body)) {
    throw new Error(`API response: expected JSON object body, got ${describeType(body)}`);
  }

  if (body.success !== true) {
    const msg = typeof body.message === 'string' && body.message ? body.message : 'API request failed';
    throw new Error(`API error: ${msg}`);
  }

  if (typeof body.message !== 'string') {
    throw new Error('API response: missing or invalid "message" field');
  }

  const payload = body.data;

  if (expectedType === 'array') {
    if (!Array.isArray(payload)) {
      throw new Error(`API response: expected an array payload, got ${describeType(payload)}`);
    }
    return payload;
  }

  if (expectedType === 'object') {
    if (!isPlainObject(payload)) {
      throw new Error(`API response: expected an object payload, got ${describeType(payload)}`);
    }
    return payload;
  }

  throw new Error(`Unsupported expectedType "${expectedType}" in validateApiResponse`);
};

const assertValidIntegerField = (obj, fieldName, minValue) => {
  const value = obj[fieldName];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minValue) {
    throw new Error(
      `API response: missing or invalid "${fieldName}" field (expected integer >= ${minValue})`
    );
  }
  return value;
};

/**
 * Validate a paginated backend response containing an items array and integer pagination metadata.
 */
export const validatePaginatedResponse = (response, itemsKey) => {
  const data = validateApiResponse(response, 'object');
  const items = data[itemsKey];

  if (!Array.isArray(items)) {
    throw new Error(
      `API response: expected "${itemsKey}" to be an array, got ${describeType(items)}`
    );
  }

  return {
    [itemsKey]: items,
    totalRecords: assertValidIntegerField(data, 'totalRecords', 0),
    currentPage: assertValidIntegerField(data, 'currentPage', 1),
    totalPages: assertValidIntegerField(data, 'totalPages', 0),
    limit: assertValidIntegerField(data, 'limit', 1),
  };
};

export default api;
