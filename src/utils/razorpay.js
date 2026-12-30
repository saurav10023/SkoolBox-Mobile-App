// src/utils/razorpay.js

const MAX_DESCRIPTION_LEN = 255;
const MAX_NOTE_LEN = 250;

const clip = (val, max) => {
  const s = String(val ?? '').trim();
  if (!s) return '';
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

export function formatItemsSummary(items = [], maxLen = 180) {
  if (!Array.isArray(items) || items.length === 0) return '';
  const parts = [];
  for (let i = 0; i < items.length; i += 1) {
    const it = items[i];
    const name = String(it?.product?.name || it?.name || 'Item').trim();
    const size = it?.size ? ` (${it.size})` : '';
    const qty = Number(it?.quantity || 1);
    const segment = `${name}${size} x ${qty}`;
    const candidate = parts.length ? `${parts.join(', ')}, ${segment}` : segment;
    if (candidate.length > maxLen) {
      const remaining = items.length - i;
      const suffix = parts.length ? ` +${remaining} more` : clip(segment, maxLen);
      return clip(`${parts.join(', ')}${suffix}`, maxLen);
    }
    parts.push(segment);
  }
  return parts.join(', ');
}

export function buildRazorpayOptions({
  key,
  amount,
  currency = 'INR',
  razorpayOrderId,
  order,
  orderItems,
  customerName,
  phoneNumber,
  email,
  deliveryAddress,
  city,
  flow = 'checkout',
  serverDescription,
  serverNotes,
  themeColor = '#2563EB',
}) {
  const orderId = order?._id ? String(order._id) : '';
  const orderLabel =
    order?.orderNumber || (orderId ? orderId.slice(-6).toUpperCase() : '');
  const resolvedItems = Array.isArray(orderItems)
    ? orderItems
    : Array.isArray(order?.orderItems)
      ? order.orderItems
      : [];
  const itemsSummary = formatItemsSummary(resolvedItems, 180);
  const totalUnits = resolvedItems.reduce(
    (sum, it) => sum + (Number(it?.quantity) || 1),
    0,
  );
  const isAdminOrder = Boolean(order?.createdByAdmin);
  const originTag = isAdminOrder ? ' (Store Order)' : '';

  let description = isAdminOrder ? 'Skool Box Store Order' : 'Skool Box Order Payment';
  if (serverDescription && String(serverDescription).trim()) {
    description = String(serverDescription).trim();
  } else if (orderLabel && itemsSummary) {
    description = `Order #${orderLabel}${originTag} - ${itemsSummary}`;
  } else if (orderLabel) {
    description = `Order #${orderLabel}${originTag} - Skool Box`;
  } else if (itemsSummary) {
    description = `Skool Box - ${itemsSummary}`;
  }

  // Keep <= 14 keys (Razorpay allows max 15 notes keys per payment/order)
  const notes = {};
  if (orderId) notes.order_id = clip(orderId, MAX_NOTE_LEN);
  if (orderLabel) notes.order_number = clip(orderLabel, MAX_NOTE_LEN);
  notes.order_source = isAdminOrder ? 'admin_created' : 'customer_checkout';
  notes.created_by_admin = isAdminOrder ? 'true' : 'false';
  notes.payment_flow = clip(flow, MAX_NOTE_LEN);
  if (customerName) notes.customer_name = clip(customerName, MAX_NOTE_LEN);
  if (phoneNumber) notes.customer_phone = clip(phoneNumber, MAX_NOTE_LEN);
  if (email) notes.customer_email = clip(email, MAX_NOTE_LEN);
  if (itemsSummary) notes.items = clip(itemsSummary, MAX_NOTE_LEN);
  if (resolvedItems.length > 0) {
    notes.item_count = `${resolvedItems.length} ${resolvedItems.length === 1 ? 'item' : 'items'} (${totalUnits} ${totalUnits === 1 ? 'unit' : 'units'})`;
  }
  if (city) notes.delivery_city = clip(city, MAX_NOTE_LEN);
  if (deliveryAddress) notes.delivery_address = clip(deliveryAddress, MAX_NOTE_LEN);
  notes.source = 'skoolbox_mobile_app';

  if (serverNotes && typeof serverNotes === 'object') {
    for (const [k, v] of Object.entries(serverNotes)) {
      if (v !== undefined && v !== null && String(v).trim()) {
        if (Object.keys(notes).length >= 14 && !(k in notes)) break;
        notes[k] = clip(v, MAX_NOTE_LEN);
      }
    }
  }

  return {
    key,
    amount: String(amount),
    currency: currency || 'INR',
    order_id: razorpayOrderId,
    name: 'Skool Box',
    description: clip(description, MAX_DESCRIPTION_LEN),
    prefill: {
      contact: String(phoneNumber || '').trim(),
      email: String(email || '').trim(),
      name: String(customerName || '').trim(),
    },
    notes,
    modal: {
      confirm_close: true,
    },
    theme: { color: themeColor },
  };
}

export function getRazorpayErrorInfo(err) {
  const code = err?.code;
  const reason = String(err?.reason || '').toLowerCase();
  const description = String(err?.description || err?.error?.description || '').trim();
  const lowerDesc = description.toLowerCase();

  const isCancelled =
    code === 0 ||
    code === 2 ||
    reason === 'payment_cancelled' ||
    lowerDesc.includes('cancel') ||
    lowerDesc.includes('dismiss');

  if (isCancelled) {
    return {
      isCancelled: true,
      message: 'Payment cancelled. Your order has been cancelled.',
    };
  }

  return {
    isCancelled: false,
    message: description
      ? `Payment failed (${description}). Your order has been cancelled.`
      : 'Payment failed. Your order has been cancelled.',
  };
}
