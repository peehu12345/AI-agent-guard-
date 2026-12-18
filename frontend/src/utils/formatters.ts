export const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);
};

export const formatPercent = (value: number) => {
  return `${(value * 100).toFixed(1)}%`;
};

export const formatDateTime = (dt: string | null) => {
  if (!dt) return 'N/A';
  return new Date(dt).toLocaleString('en-IN', {
    dateStyle: 'short',
    timeStyle: 'medium'
  });
};

export const formatConfidence = (c: number) => {
  return `${(c * 100).toFixed(0)}%`;
};

export const extractApiError = (err: unknown, fallback: string): string => {
  const detail = (err as any)?.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const firstMsg = detail[0]?.msg;
    if (typeof firstMsg === 'string' && firstMsg.trim()) {
      return firstMsg.replace(/^Value error,\s*/i, '');
    }
  }
  return fallback;
};
