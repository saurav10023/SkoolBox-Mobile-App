// src/utils/generateInvoice.js
import { Platform } from 'react-native';
import { generatePDF } from 'react-native-html-to-pdf';
import Share from 'react-native-share';

const escapeHtml = val =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatCurrency = amount => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

const formatDate = dateStr => {
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return String(dateStr || '');
  }
};

export async function generateInvoice(order) {
  if (!order) throw new Error('Order data is missing');

  const orderLabel = order.orderNumber || order._id?.slice(-6).toUpperCase() || 'ORDER';
  const safeFileName = `SkoolBox-Invoice-${String(orderLabel).replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const items = order.orderItems || [];

  const rowsHtml = items
    .map((item, idx) => {
      const name = escapeHtml(item.product?.name || item.name || 'Product');
      const size = escapeHtml(item.size || '-');
      const qty = Number(item.quantity || 1);
      const price = Number(item.price || 0);
      return `
        <tr>
          <td>${idx + 1}</td>
          <td>${name}</td>
          <td>${size}</td>
          <td class="num">${qty}</td>
          <td class="num">${formatCurrency(price)}</td>
          <td class="num">${formatCurrency(price * qty)}</td>
        </tr>
      `;
    })
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, Helvetica, sans-serif; color: #111827; padding: 28px; font-size: 13px; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #2563EB; padding-bottom: 16px; margin-bottom: 20px; }
          .brand { font-size: 22px; font-weight: 800; color: #1D4ED8; }
          .brand-sub { font-size: 11px; color: #6B7280; letter-spacing: 2px; margin-top: 2px; }
          .inv-title { text-align: right; }
          .inv-title h1 { margin: 0; font-size: 18px; color: #111827; }
          .inv-title p { margin: 4px 0 0; color: #6B7280; font-size: 12px; }
          .grid { display: flex; justify-content: space-between; gap: 20px; margin-bottom: 20px; }
          .box { flex: 1; background: #F8FAFF; border: 1px solid #DBEAFE; border-radius: 8px; padding: 12px; }
          .box h3 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.8px; color: #2563EB; }
          .box p { margin: 3px 0; color: #374151; line-height: 1.4; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          th { background: #EFF6FF; color: #1D4ED8; text-align: left; padding: 9px 10px; font-size: 12px; border-bottom: 1px solid #BFDBFE; }
          td { padding: 9px 10px; border-bottom: 1px solid #E5E7EB; color: #1F2937; }
          .num { text-align: right; }
          .total-row { margin-top: 16px; display: flex; justify-content: flex-end; }
          .total-box { min-width: 220px; background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; }
          .total-label { font-weight: 700; color: #374151; }
          .total-val { font-size: 18px; font-weight: 800; color: #1D4ED8; }
          .footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #E5E7EB; text-align: center; color: #9CA3AF; font-size: 11px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">Skool Box</div>
            <div class="brand-sub">SCHOOL STORE</div>
          </div>
          <div class="inv-title">
            <h1>INVOICE</h1>
            <p>Order #${escapeHtml(orderLabel)}</p>
            <p>Date: ${escapeHtml(formatDate(order.createdAt))}</p>
          </div>
        </div>

        <div class="grid">
          <div class="box">
            <h3>Delivery Address</h3>
            <p>${escapeHtml(order.deliveryAddress || '-')}</p>
            <p>${escapeHtml(order.city || '-')}</p>
            <p>Phone: ${escapeHtml(order.phoneNumber || '-')}</p>
          </div>
          <div class="box">
            <h3>Payment & Status</h3>
            <p>Order Status: <strong>${escapeHtml(order.orderStatus || '-')}</strong></p>
            <p>Payment Method: <strong>${escapeHtml(order.paymentMethod || '-')}</strong></p>
            <p>Payment Status: <strong>${escapeHtml(order.paymentStatus || '-')}</strong></p>
            ${order.transactionId ? `<p>Txn ID: ${escapeHtml(order.transactionId)}</p>` : ''}
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Item</th>
              <th>Size</th>
              <th class="num">Qty</th>
              <th class="num">Unit Price</th>
              <th class="num">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="total-row">
          <div class="total-box">
            <span class="total-label">Total Amount</span>
            <span class="total-val">${formatCurrency(order.totalAmount)}</span>
          </div>
        </div>

        <div class="footer">
          Thank you for shopping with Skool Box. This is a computer-generated invoice.
        </div>
      </body>
    </html>
  `;

  const pdfOptions = {
    html,
    fileName: safeFileName,
  };
  if (Platform.OS === 'ios') {
    pdfOptions.directory = 'Documents';
  }
  const result = await generatePDF(pdfOptions);

  if (!result?.filePath) {
    throw new Error('PDF file could not be generated');
  }

  const fileUrl =
    Platform.OS === 'android' && !result.filePath.startsWith('file://')
      ? `file://${result.filePath}`
      : result.filePath;

  try {
    await Share.open({
      url: fileUrl,
      type: 'application/pdf',
      title: `Invoice #${orderLabel}`,
      filename: `${safeFileName}.pdf`,
      saveToFiles: true,
    });
  } catch (err) {
    // User dismissing the share sheet is not an error
    const msg = String(err?.message || '');
    if (!msg.includes('User did not share') && !msg.includes('cancelled')) {
      throw err;
    }
  }

  return result.filePath;
}
