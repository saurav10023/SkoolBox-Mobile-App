// src/admin/productUtils.js
export const SIZE_LOW_THRESHOLD = 3;
export const TOTAL_LOW_THRESHOLD = 5;

export const COLORS = {
  primary: '#2563EB',
  primarySoft: '#EFF6FF',
  text: '#111827',
  body: '#374151',
  muted: '#6B7280',
  faint: '#9CA3AF',
  border: '#E5EAF1',
  surface: '#FFFFFF',
  subtle: '#F8FAFC',
  chip: '#F1F5F9',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  warn: '#B45309',
  warnSoft: '#FEF3C7',
  ok: '#15803D',
  okSoft: '#DCFCE7',
};

export const getStockStatus = product => {
  const sizes = (product.sizes || []).map(s => ({ ...s, stockNum: Number(s.stock) || 0 }));
  const total = sizes.reduce((sum, s) => sum + s.stockNum, 0);
  const outOfStock = sizes.every(s => s.stockNum <= 0); // also true when there are no sizes
  const lowStock =
    !outOfStock &&
    (total < TOTAL_LOW_THRESHOLD ||
      sizes.some(s => s.stockNum > 0 && s.stockNum < SIZE_LOW_THRESHOLD));
  return { total, outOfStock, lowStock, sizes };
};

export const getSizeColor = stock =>
  stock <= 0 ? COLORS.danger : stock < SIZE_LOW_THRESHOLD ? COLORS.warn : COLORS.body;

export const getMinPrice = product =>
  product.sizes?.length ? Math.min(...product.sizes.map(s => Number(s.price) || 0)) : null;

export const formatAmount = value => `₹${(Number(value) || 0).toLocaleString('en-IN')}`;

export const formatPriceRange = product => {
  const min = getMinPrice(product);
  if (min === null) return '—';
  const max = Math.max(...product.sizes.map(s => Number(s.price) || 0));
  return min === max ? formatAmount(min) : `${formatAmount(min)} – ${formatAmount(max)}`;
};

export const getCategory = product => product.category?.trim().toLowerCase() || 'uncategorized';

export const titleCase = value => value.charAt(0).toUpperCase() + value.slice(1);

// Cancelled, failed and refunded purchases are not sales.
const NOT_A_SALE_PAYMENT = ['failed', 'refund_initiated', 'refund_completed'];
export const isSale = item =>
  item?.orderStatus !== 'cancelled' && !NOT_A_SALE_PAYMENT.includes(item?.paymentStatus);