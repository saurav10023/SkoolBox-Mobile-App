// src/components/Footer.jsx  (full & compact variants)
import React, { memo } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppAlert } from '@/context/AlertContext';
import {
  ArrowUp,
  Backpack,
  ChevronRight,
  Clock,
  Home,
  LayoutGrid,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  PenLine,
  Phone,
  Shirt,
  ShoppingCart,
} from 'lucide-react-native';

const logo = require('@/images/logo.webp');

const PHONE = '917004335880';
const EMAIL = 'skoolboxgumla@gmail.com';
const PORTFOLIO_URL = 'https://portfolio-five-orpin-qp04v1u332.vercel.app/';
const WA_LINK = `https://wa.me/${PHONE}?text=${encodeURIComponent(
  'Hi! I have a question about Skool Box Store.',
)}`;

const FULL_LINKS = [
  { label: 'Uniforms', section: 'uniform', Icon: Shirt },
  { label: 'Bags', section: 'bags', Icon: Backpack },
  { label: 'Stationery', section: 'stationery', Icon: PenLine },
  { label: 'Cart', screen: 'Cart', Icon: ShoppingCart },
  { label: 'My orders', screen: 'Profile', Icon: Package },
  { label: 'Contact', screen: 'Contact', Icon: Phone },
];

const COMPACT_LINKS = [
  { label: 'Home', screen: 'Home', Icon: Home },
  { label: 'Catalog', screen: 'Catalog', Icon: LayoutGrid },
  { label: 'Cart', screen: 'Cart', Icon: ShoppingCart },
  { label: 'Orders', screen: 'Profile', Icon: Package },
  { label: 'Contact', screen: 'Contact', Icon: Phone },
];

const openExternal = async (url, showAlert) => {
  try {
    await Linking.openURL(url);
  } catch {
    showAlert({
      title: 'Unable to open',
      message: 'Could not open this link on your device.',
      tone: 'warning',
      confirmLabel: 'OK',
    });
  }
};

const Row = ({ Icon, label, onPress, last }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    style={({ pressed }) => [styles.row, !last && styles.divider, pressed && styles.pressed]}
  >
    <Icon size={18} color="#2563EB" strokeWidth={1.9} />
    <Text style={styles.rowText}>{label}</Text>
    <ChevronRight size={16} color="#9CA3AF" />
  </Pressable>
);

function Footer({ variant = 'full', onSectionPress, onBackToTop, extraBottom = 0 }) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { showAlert } = useAppAlert();
  const full = variant !== 'compact';

  const now = new Date();
  const day = now.getDay(); // 0 = Sunday
  const hour = now.getHours();
  const isOpen = day !== 0 && hour >= 9 && hour < 18;

  const handleLinkPress = item => {
    if (!item.section) navigation.navigate(item.screen);
    else if (onSectionPress) onSectionPress(item.section);
    else navigation.navigate('Home', { scrollTo: item.section });
  };

  return (
    <View style={[styles.root, { paddingBottom: Math.max(insets.bottom, 12) + extraBottom }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Pressable
            onPress={() => navigation.navigate('Home')}
            accessibilityLabel="Skool Box Gumla, home"
            style={styles.brand}
          >
            <Image source={logo} style={styles.logo} resizeMode="contain" />
            <View>
              <Text style={styles.brandName}>Skool Box</Text>
              <Text style={styles.muted}>Gumla, Jharkhand</Text>
            </View>
          </Pressable>
          <View style={[styles.status, isOpen ? styles.statusOpen : styles.statusClosed]}>
            <Text style={[styles.statusText, { color: isOpen ? '#15803D' : '#B91C1C' }]}>
              {isOpen ? 'Open now' : 'Closed'}
            </Text>
          </View>
        </View>

        {full && (
          <>
            <View style={styles.card}>
              <Row Icon={MessageCircle} label="Chat on WhatsApp" onPress={() => openExternal(WA_LINK, showAlert)} />
              <Row Icon={Phone} label="+91 70043 35880" onPress={() => openExternal(`tel:+${PHONE}`, showAlert)} />
              <Row Icon={Mail} label={EMAIL} onPress={() => openExternal(`mailto:${EMAIL}`, showAlert)} />
              <Row Icon={MapPin} label="Visit our store" onPress={() => navigation.navigate('Contact')} last />
            </View>

            <View style={styles.hoursCard}>
              <View style={styles.hoursHead}>
                <Clock size={16} color="#2563EB" />
                <Text style={styles.hoursTitle}>Store hours</Text>
              </View>
              <View style={[styles.hoursRow, day !== 0 && styles.today]}>
                <Text style={styles.hoursDay}>Monday – Saturday</Text>
                <Text style={styles.hoursTime}>9 AM – 6 PM</Text>
              </View>
              <View style={[styles.hoursRow, day === 0 && styles.today]}>
                <Text style={styles.hoursDay}>Sunday</Text>
                <Text style={[styles.hoursTime, styles.closed]}>Closed</Text>
              </View>
            </View>
          </>
        )}

        <View style={styles.links}>
          {(full ? FULL_LINKS : COMPACT_LINKS).map(({ Icon, ...item }) => (
            <Pressable
              key={item.label}
              onPress={() => handleLinkPress(item)}
              accessibilityRole="button"
              style={({ pressed }) => [full ? styles.cell3 : styles.cell5, pressed && styles.pressed]}
            >
              <View style={styles.tile}>
                <Icon size={20} color="#2563EB" strokeWidth={1.9} />
                <Text style={styles.linkText} numberOfLines={1}>
                  {item.label}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>

        <View style={styles.bottom}>
          <View style={styles.credits}>
            <Text style={styles.small}>© {now.getFullYear()} Skool Box Store</Text>
            <View style={styles.legalLinksRow}>
              <Pressable
                onPress={() => navigation.navigate('Legal', { tab: 'privacy' })}
                hitSlop={6}
                accessibilityRole="link"
              >
                <Text style={styles.legalLink}>Privacy Policy</Text>
              </Pressable>
              <Text style={styles.small}>·</Text>
              <Pressable
                onPress={() => navigation.navigate('Legal', { tab: 'terms' })}
                hitSlop={6}
                accessibilityRole="link"
              >
                <Text style={styles.legalLink}>Terms of Service</Text>
              </Pressable>
            </View>
            <Pressable onPress={() => openExternal(PORTFOLIO_URL, showAlert)} hitSlop={8}>
              <Text style={styles.small}>
                Developed by <Text style={styles.dev}>Kumar Saurav</Text>
              </Text>
            </Pressable>
          </View>
          {!!onBackToTop && (
            <Pressable
              onPress={onBackToTop}
              accessibilityLabel="Back to top"
              style={({ pressed }) => [styles.topBtn, pressed && styles.pressed]}
            >
              <ArrowUp size={18} color="#374151" />
            </Pressable>
          )}
        </View>

        {!full && (
          <Pressable onPress={() => openExternal(WA_LINK, showAlert)} style={styles.waLink}>
            <MessageCircle size={16} color="#2563EB" />
            <Text style={styles.waText}>Chat on WhatsApp</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export default memo(Footer);

const styles = StyleSheet.create({
  root: {
    marginTop: 16,
    paddingTop: 24,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EEF2F7',
  },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: 16 },
  pressed: { opacity: 0.6 },
  muted: { fontSize: 12, color: '#6B7280' },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 40, height: 40, borderRadius: 12 },
  brandName: { fontSize: 17, fontWeight: '800', color: '#111827', letterSpacing: -0.3 },
  status: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  statusOpen: { backgroundColor: '#F0FDF4' },
  statusClosed: { backgroundColor: '#FEF2F2' },
  statusText: { fontSize: 11, fontWeight: '700' },

  card: { borderRadius: 16, backgroundColor: '#F8FAFC', paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50 },
  divider: { borderBottomWidth: 1, borderBottomColor: '#EEF2F7' },
  rowText: { flex: 1, fontSize: 14, fontWeight: '500', color: '#111827' },
  hoursCard: { padding: 8, borderRadius: 16, borderWidth: 1, borderColor: '#EEF2F7' },
  hoursHead: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8 },
  hoursTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  hoursRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderRadius: 10,
  },
  today: { backgroundColor: '#EFF6FF' },
  hoursDay: { fontSize: 13, color: '#4B5563' },
  hoursTime: { fontSize: 13, fontWeight: '700', color: '#111827' },
  closed: { color: '#B91C1C' },

  links: { flexDirection: 'row', flexWrap: 'wrap', margin: -4 },
  cell3: { width: '33.333%', padding: 4 },
  cell5: { width: '20%', padding: 4 },
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 68,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
  },
  linkText: { fontSize: 11, fontWeight: '600', color: '#374151' },

  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F7',
  },
  credits: { flex: 1, gap: 4 },
  legalLinksRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  legalLink: { fontSize: 11, fontWeight: '600', color: '#2563EB' },
  small: { fontSize: 11, color: '#9CA3AF' },
  dev: { color: '#4B5563', fontWeight: '600' },
  topBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  waLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 40 },
  waText: { fontSize: 13, fontWeight: '700', color: '#2563EB' },
});