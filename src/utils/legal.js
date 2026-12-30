// src/utils/legal.js
import { Linking } from 'react-native';

export const LEGAL_LAST_UPDATED = 'December 2026';
export const SUPPORT_WHATSAPP_NUMBER = '917004335880';
export const SUPPORT_WHATSAPP_DISPLAY = '+91 70043 35880';
export const SUPPORT_EMAIL = 'skoolboxgumla@gmail.com';
export const STORE_LOCATION = 'Skool Box Store, Gumla, Jharkhand, India';

export function buildDeleteAccountWhatsAppUrl(user) {
  const lines = [
    'Hello Skool Box Team,',
    '',
    'I would like to request permanent deletion of my Skool Box account and associated personal data.',
  ];

  const details = [];
  if (user?.username) details.push(`Username: ${user.username}`);
  if (user?.mobileNumber) details.push(`Mobile: +91 ${user.mobileNumber}`);
  if (user?.email) details.push(`Email: ${user.email}`);
  if (user?._id) details.push(`Account ID: ${user._id}`);

  if (details.length > 0) {
    lines.push('', ...details);
  } else {
    lines.push('', 'Registered Mobile Number: <enter 10-digit number>');
  }

  lines.push('', 'Please confirm once my account deletion request has been processed.');
  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function promptDeleteAccountViaWhatsApp({ user, showAlert }) {
  const openWhatsApp = async () => {
    const url = buildDeleteAccountWhatsAppUrl(user);
    try {
      await Linking.openURL(url);
    } catch {
      showAlert?.({
        title: 'Unable to open WhatsApp',
        message: `Could not launch WhatsApp on this device. You can also email ${SUPPORT_EMAIL} to request account deletion.`,
        tone: 'warning',
        confirmLabel: 'OK',
      });
    }
  };

  if (!showAlert) {
    return openWhatsApp();
  }

  return showAlert({
    title: 'Request account deletion?',
    message:
      'This opens WhatsApp with a pre-filled deletion request for your account. Your profile, saved addresses, and push notification tokens will be removed once verified. Order records required for completed or pending refund accounting are retained only as required by law.',
    tone: 'danger',
    confirmLabel: 'Open WhatsApp',
    cancelLabel: 'Cancel',
    onConfirm: openWhatsApp,
  });
}

export const PRIVACY_SECTIONS = [
  {
    title: '1. Information We Collect',
    body:
      'When you create an account or place an order on Skool Box, we collect your username, mobile number, optional email address, optional profile photo, saved delivery addresses, cart items, and order history. We also store a device Firebase Cloud Messaging (FCM) token if you allow notifications so we can send order and payment updates.',
  },
  {
    title: '2. How We Use Your Data',
    body:
      'Your information is used strictly to verify your account via OTP, process and deliver school uniforms, bags, socks, and stationery orders across Gumla district, issue PDF invoices, provide customer support, and send essential order or account notifications.',
  },
  {
    title: '3. Payments & Third-Party Services',
    body:
      'Online payments are processed securely through Razorpay. Skool Box does not collect or store your card numbers, UPI PINs, or bank passwords. We use Google Firebase for mobile OTP verification and push notifications, and Cloudinary to host product and optional profile images.',
  },
  {
    title: '4. Data Sharing & Security',
    body:
      'We never sell or rent your personal information to third parties. Data is shared only with delivery staff and payment/cloud infrastructure providers strictly as required to fulfill your orders. Authentication tokens are stored in encrypted device storage (Android Keystore / iOS Keychain).',
  },
  {
    title: '5. Your Rights & Account Deletion',
    body:
      `You can update your profile and delete saved addresses directly inside Profile settings at any time. To permanently delete your account and personal data, use the "Delete Account via WhatsApp" option below or in Profile settings, or email ${SUPPORT_EMAIL}.`,
  },
];

export const TERMS_SECTIONS = [
  {
    title: '1. Store & Eligibility',
    body:
      `Skool Box is operated by ${STORE_LOCATION}. By creating an account or placing an order through the Skool Box mobile app, you agree to these Terms of Service and our Privacy Policy.`,
  },
  {
    title: '2. Accounts & Accuracy',
    body:
      'You are responsible for maintaining the confidentiality of your login credentials and providing accurate contact and delivery details (including a valid 10-digit mobile number and delivery address within our service area).',
  },
  {
    title: '3. Orders, Pricing & Availability',
    body:
      'All product prices are listed in Indian Rupees (INR). Product and size availability are subject to real-time stock. Store-assisted manual orders created by an administrator appear directly in your account history when linked to your registered profile.',
  },
  {
    title: '4. Payments',
    body:
      'Orders placed directly in the app use secure online payment powered by Razorpay (UPI, cards, or netbanking). Payment is confirmed only after gateway verification. Failed or cancelled payment sessions automatically cancel unpaid online reservations and restore product stock.',
  },
  {
    title: '5. Delivery, Cancellations & Refunds',
    body:
      'Deliveries currently serve the Gumla district region. You may cancel eligible orders from Order Details before they are shipped. Paid online orders that are cancelled are marked for refund processing back to your original payment method.',
  },
  {
    title: '6. Support & Contact',
    body:
      `For order questions, returns, sizing help, or policy inquiries, contact Skool Box Store on WhatsApp (${SUPPORT_WHATSAPP_DISPLAY}) or email ${SUPPORT_EMAIL} (Monday–Saturday, 9 AM–6 PM).`,
  },
];
