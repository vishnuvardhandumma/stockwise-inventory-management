const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('en-IN');

const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const formatINR = (value) => {
  const numericValue = Number(value);
  return inrFormatter.format(Number.isFinite(numericValue) ? numericValue : 0);
};

export const formatNumber = (value) => {
  const numericValue = Number(value);
  return numberFormatter.format(Number.isFinite(numericValue) ? numericValue : 0);
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return dateTimeFormatter.format(date);
};
