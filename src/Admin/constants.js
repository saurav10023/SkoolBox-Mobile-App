// src/admin/constants.js
import {
  FilePlus2,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
} from 'lucide-react-native';

export const TABS = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', Icon: ShoppingBag },
  { id: 'create-order', label: 'Create Order', Icon: FilePlus2 },
  { id: 'products', label: 'Products', Icon: Package },
  { id: 'users', label: 'Users', Icon: Users },
];

export const ORDER_STATUSES = ['placed', 'processing', 'shipped', 'delivered'];

export const STATUS_COLORS = {
  placed: { bg: '#DBEAFE', text: '#1D4ED8' },
  processing: { bg: '#FEF9C3', text: '#A16207' },
  shipped: { bg: '#F3E8FF', text: '#7E22CE' },
  delivered: { bg: '#DCFCE7', text: '#15803D' },
  cancelled: { bg: '#FEE2E2', text: '#B91C1C' },
};

export const PAYMENT_COLORS = {
  pending: { bg: '#FEF9C3', text: '#A16207' },
  paid: { bg: '#DCFCE7', text: '#15803D' },
  failed: { bg: '#FEE2E2', text: '#B91C1C' },
  refund_initiated: { bg: '#FFEDD5', text: '#C2410C' },
  refund_completed: { bg: '#CCFBF1', text: '#0F766E' },
};
