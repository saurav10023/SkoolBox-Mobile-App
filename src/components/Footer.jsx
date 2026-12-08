// src/components/Footer.jsx  (port of web Footer.jsx with full & compact variants)
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import {
  ArrowRight,
  ArrowUp,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react-native';

const logo = require('@/images/logo.webp');

const BLUE = '#2563EB';
const AMBER = '#F59E0B';
const WHATSAPP_NUMBER = '917004335880';
const PORTFOLIO_URL = 'https://portfolio-five-orpin-qp04v1u332.vercel.app/';
const WHATSAPP_DEFAULT_MSG = encodeURIComponent('Hi! I have a question about Skool Box Store.');
const WA_LINK = `https://wa.me/${WHATSAPP_NUMBER}?text=${WHATSAPP_DEFAULT_MSG}`;

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const STORE_HOURS = [1, 2, 3, 4, 5, 6, 0].map(i => ({
  day: DAYS[i],
  index: i,
  open: i !== 0,
}));

const FULL_QUICK_LINKS = [
  { label: 'Home', screen: 'Home' },
  { label: 'Uniforms', section: 'uniform' },
  { label: 'Bags', section: 'bags' },
  { label: 'Stationery', section: 'stationery' },
  { label: 'Cart', screen: 'Cart' },
  { label: 'My orders', screen: 'Profile' },
  { label: 'Contact us', screen: 'Contact' },
];

const COMPACT_LINKS = [
  { label: 'Home', screen: 'Home' },
  { label: 'Catalog', screen: 'Catalog' },
  { label: 'Cart', screen: 'Cart' },
  { label: 'My orders', screen: 'Profile' },
  { label: 'Contact', screen: 'Contact' },
];

const WhatsAppIcon = ({ size = 18, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </Svg>
);

const InstagramIcon = ({ size = 15, color = '#9CA3AF' }) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5z" />
    <Path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <Path d="M17.5 6.5h.01" />
  </Svg>
);

const FacebookIcon = ({ size = 15, color = '#9CA3AF' }) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
  </Svg>
);

const openExternal = async url => {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Unable to open', 'Could not open this link on your device.');
  }
};

export default function Footer({
  variant = 'full',
  onSectionPress,
  onBackToTop,
  extraBottom = 0,
}) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  const dayIndex = now.getDay();
  const isOpenNow = dayIndex !== 0 && now.getHours() >= 9 && now.getHours() < 18;

  const isTablet = width >= 720;
  const sidePad = Math.max(insets.left, insets.right, 12);
  const bottomPad = Math.max(insets.bottom, 12) + 12 + extraBottom;

  const handleLinkPress = item => {
    if (item.section) {
      if (onSectionPress) {
        onSectionPress(item.section);
      } else {
        navigation.navigate('Home', { scrollTo: item.section });
      }
      return;
    }
    if (item.screen) {
      navigation.navigate(item.screen);
    }
  };

  if (variant === 'compact') {
    return (
      <View
        style={[
          styles.rootCompact,
          {
            paddingHorizontal: sidePad,
            paddingBottom: bottomPad,
          },
        ]}
      >
        <View style={styles.accentStrip}>
          <View style={[styles.accentPart, { backgroundColor: BLUE }]} />
          <View style={[styles.accentPart, { backgroundColor: AMBER }]} />
          <View style={[styles.accentPart, { backgroundColor: BLUE }]} />
        </View>

        <View style={styles.panelCompact}>
          <View style={styles.compactTopRow}>
            <Pressable
              onPress={() => navigation.navigate('Home')}
              style={styles.brandRow}
              accessibilityLabel="Skool Box Gumla, home"
            >
              <View style={styles.badgeRingSm}>
                <View style={styles.badgeFace}>
                  <Image source={logo} style={styles.logoImg} resizeMode="contain" />
                </View>
              </View>
              <View>
                <Text style={styles.brandNameSm}>Skool Box</Text>
                <View style={styles.brandSubRow}>
                  <View style={styles.brandDot} />
                  <Text style={styles.brandSubSm}>Gumla</Text>
                </View>
              </View>
            </Pressable>

            <View style={styles.compactActions}>
              <View style={[styles.statusPill, isOpenNow ? styles.statusOpen : styles.statusClosed]}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isOpenNow ? '#4ADE80' : '#F87171' },
                  ]}
                />
                <Text style={[styles.statusText, { color: isOpenNow ? '#4ADE80' : '#F87171' }]}>
                  {isOpenNow ? 'Open' : 'Closed'}
                </Text>
              </View>

              <Pressable
                onPress={() => openExternal(WA_LINK)}
                style={({ pressed }) => [styles.waMiniBtn, pressed && styles.pressed]}
                accessibilityLabel="Chat on WhatsApp"
              >
                <WhatsAppIcon size={14} color="#fff" />
                <Text style={styles.waMiniText}>WhatsApp</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.compactLinksWrap}>
            {COMPACT_LINKS.map(item => (
              <Pressable
                key={item.label}
                onPress={() => handleLinkPress(item)}
                style={({ pressed }) => [styles.compactLinkPill, pressed && styles.pressed]}
              >
                <Text style={styles.compactLinkText}>{item.label}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.compactBottomBar}>
            <Text style={styles.copyText}>
              © {now.getFullYear()} Skool Box Store
            </Text>
            <View style={styles.devRow}>
              <Pressable onPress={() => openExternal(PORTFOLIO_URL)} hitSlop={6}>
                <Text style={styles.devText}>
                  By <Text style={styles.devName}>Kumar Saurav</Text>
                </Text>
              </Pressable>
              {!!onBackToTop && (
                <Pressable
                  onPress={onBackToTop}
                  style={({ pressed }) => [styles.topBtnSm, pressed && styles.pressed]}
                  accessibilityLabel="Back to top"
                >
                  <ArrowUp size={14} color="#D1D5DB" />
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.rootFull,
        {
          paddingHorizontal: sidePad,
          paddingBottom: bottomPad,
        },
      ]}
    >
      <View style={styles.accentStrip}>
        <View style={[styles.accentPart, { backgroundColor: BLUE }]} />
        <View style={[styles.accentPart, { backgroundColor: AMBER }]} />
        <View style={[styles.accentPart, { backgroundColor: BLUE }]} />
      </View>

      <View style={[styles.blob, styles.blobBlue]} pointerEvents="none" />
      <View style={[styles.blob, styles.blobAmber]} pointerEvents="none" />

      <View style={styles.panelFull}>
        {/* WhatsApp CTA strip */}
        <View style={[styles.ctaStrip, isTablet && styles.ctaStripWide]}>
          <View style={styles.ctaInfo}>
            <View style={styles.waChip}>
              <WhatsAppIcon size={20} color="#fff" />
            </View>
            <View style={styles.flex1}>
              <Text style={styles.ctaTitle}>Questions about sizes or orders?</Text>
              <Text style={styles.ctaSub}>Message us on WhatsApp — we reply quickly.</Text>
            </View>
          </View>

          <Pressable
            onPress={() => openExternal(WA_LINK)}
            style={({ pressed }) => [
              styles.waBtn,
              !isTablet && styles.waBtnFull,
              pressed && styles.pressed,
            ]}
          >
            <MessageCircle size={15} color="#fff" />
            <Text style={styles.waBtnText}>Start chat</Text>
          </Pressable>
        </View>

        {/* Main Body */}
        <View style={[styles.mainBody, isTablet && styles.mainBodyWide]}>
          {/* Column 1: Brand + contact */}
          <View style={[styles.colSection, isTablet && styles.colBrandWide]}>
            <Pressable
              onPress={() => navigation.navigate('Home')}
              style={styles.brandRow}
              accessibilityLabel="Skool Box Gumla, home"
            >
              <View style={styles.badgeRing}>
                <View style={styles.badgeFace}>
                  <Image source={logo} style={styles.logoImg} resizeMode="contain" />
                </View>
              </View>
              <View>
                <Text style={styles.brandName}>Skool Box</Text>
                <View style={styles.brandSubRow}>
                  <View style={styles.brandDot} />
                  <Text style={styles.brandSub}>Gumla</Text>
                </View>
              </View>
            </Pressable>

            <Text style={styles.desc}>
              Your one-stop shop for school essentials — uniforms, bags, socks and stationery for
              primary school students across the Gumla district.
            </Text>

            <View style={styles.contactList}>
              <Pressable
                onPress={() => openExternal(`tel:+${WHATSAPP_NUMBER}`)}
                style={styles.contactRow}
              >
                <View style={styles.chip}>
                  <Phone size={13} color="#9CA3AF" />
                </View>
                <Text style={styles.contactText}>+91 70043 35880</Text>
              </Pressable>

              <Pressable
                onPress={() => openExternal('mailto:skoolboxgumla@gmail.com')}
                style={styles.contactRow}
              >
                <View style={styles.chip}>
                  <Mail size={13} color="#9CA3AF" />
                </View>
                <Text style={styles.contactText}>skoolboxgumla@gmail.com</Text>
              </Pressable>

              <Pressable
                onPress={() => navigation.navigate('Contact')}
                style={styles.contactRow}
              >
                <View style={styles.chip}>
                  <MapPin size={13} color="#9CA3AF" />
                </View>
                <Text style={styles.contactMuted}>Gumla, Jharkhand, India</Text>
              </Pressable>
            </View>

            <View style={styles.socialRow}>
              <Pressable
                onPress={() => navigation.navigate('Contact')}
                style={({ pressed }) => [styles.chipBtn, pressed && styles.pressed]}
                accessibilityLabel="Instagram"
              >
                <InstagramIcon size={15} color="#9CA3AF" />
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate('Contact')}
                style={({ pressed }) => [styles.chipBtn, pressed && styles.pressed]}
                accessibilityLabel="Facebook"
              >
                <FacebookIcon size={15} color="#9CA3AF" />
              </Pressable>
              <Pressable
                onPress={() => openExternal(`https://wa.me/${WHATSAPP_NUMBER}`)}
                style={({ pressed }) => [styles.chipBtn, pressed && styles.pressed]}
                accessibilityLabel="WhatsApp"
              >
                <WhatsAppIcon size={16} color="#9CA3AF" />
              </Pressable>
            </View>
          </View>

          {/* Column 2: Quick links */}
          <View style={[styles.colSection, isTablet && styles.colFlex]}>
            <Text style={styles.colHeading}>Quick links</Text>
            <View style={styles.quickGrid}>
              {FULL_QUICK_LINKS.map(item => (
                <Pressable
                  key={item.label}
                  onPress={() => handleLinkPress(item)}
                  style={({ pressed }) => [styles.quickPill, pressed && styles.pressed]}
                >
                  <Text style={styles.quickPillText}>{item.label}</Text>
                  <ArrowRight size={13} color="#60A5FA" />
                </Pressable>
              ))}
            </View>
          </View>

          {/* Column 3: Store hours */}
          <View style={[styles.colSection, isTablet && styles.colFlex]}>
            <View style={styles.hoursHeader}>
              <View style={styles.hoursTitleRow}>
                <Clock size={15} color="#60A5FA" />
                <Text style={styles.colHeading}>Store hours</Text>
              </View>
              <View style={[styles.statusPill, isOpenNow ? styles.statusOpen : styles.statusClosed]}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isOpenNow ? '#4ADE80' : '#F87171' },
                  ]}
                />
                <Text style={[styles.statusText, { color: isOpenNow ? '#4ADE80' : '#F87171' }]}>
                  {isOpenNow ? 'Open now' : 'Closed now'}
                </Text>
              </View>
            </View>

            <View style={styles.daysRow}>
              {STORE_HOURS.map(({ day, index, open }) => {
                const isToday = index === dayIndex;
                return (
                  <View key={day} style={styles.dayCol}>
                    <Text
                      style={[
                        styles.dayLabel,
                        { color: isToday ? '#60A5FA' : '#6B7280' },
                      ]}
                    >
                      {day}
                    </Text>
                    <View
                      style={[
                        styles.dayCircle,
                        open ? styles.dayOpen : styles.dayClosed,
                        isToday && (open ? styles.dayTodayOpen : styles.dayTodayClosed),
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayMark,
                          {
                            color: isToday
                              ? open
                                ? '#FFFFFF'
                                : '#F87171'
                              : open
                                ? '#D1D5DB'
                                : '#6B7280',
                          },
                        ]}
                      >
                        {open ? '✓' : '✕'}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            <View style={styles.hoursCard}>
              <View style={styles.hoursCardRow}>
                <Text style={styles.hoursLabel}>Monday to Saturday</Text>
                <Text style={styles.hoursValue}>9:00 AM – 6:00 PM</Text>
              </View>
              <View style={styles.hoursDivider} />
              <View style={styles.hoursCardRow}>
                <Text style={styles.hoursLabel}>Sunday</Text>
                <Text style={styles.hoursClosedText}>Closed</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Bottom bar */}
        <View style={[styles.bottomBar, isTablet && styles.bottomBarWide]}>
          <Text style={styles.copyText}>
            © {now.getFullYear()} Skool Box Store. All rights reserved.
          </Text>
          <View style={styles.devRow}>
            <Pressable onPress={() => openExternal(PORTFOLIO_URL)} hitSlop={6}>
              <Text style={styles.devText}>
                Developed by <Text style={styles.devName}>Kumar Saurav</Text>
              </Text>
            </Pressable>
            {!!onBackToTop && (
              <Pressable
                onPress={onBackToTop}
                style={({ pressed }) => [styles.chipBtn, pressed && styles.pressed]}
                accessibilityLabel="Back to top"
              >
                <ArrowUp size={15} color="#D1D5DB" />
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  pressed: { opacity: 0.8 },

  rootFull: {
    backgroundColor: '#0B1220',
    paddingTop: 28,
    overflow: 'hidden',
    position: 'relative',
  },
  rootCompact: {
    backgroundColor: '#0B1220',
    paddingTop: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  accentStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    flexDirection: 'row',
    opacity: 0.9,
  },
  accentPart: { flex: 1 },

  blob: { position: 'absolute', borderRadius: 999 },
  blobBlue: {
    width: 260,
    height: 260,
    top: -80,
    right: -60,
    backgroundColor: 'rgba(37,99,235,0.16)',
  },
  blobAmber: {
    width: 220,
    height: 220,
    bottom: -60,
    left: -60,
    backgroundColor: 'rgba(245,158,11,0.12)',
  },

  panelFull: {
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  panelCompact: {
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 14,
    gap: 12,
  },

  /* Compact variant */
  compactTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  compactActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  waMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#16A34A',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  waMiniText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  compactLinksWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  compactLinkPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  compactLinkText: { fontSize: 12, fontWeight: '600', color: '#D1D5DB' },
  compactBottomBar: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  topBtnSm: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },

  /* CTA strip */
  ctaStrip: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 12,
    backgroundColor: 'rgba(34,197,94,0.09)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  ctaStripWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ctaInfo: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  waChip: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16A34A',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
  },
  ctaTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  ctaSub: { color: '#9CA3AF', fontSize: 12, marginTop: 2 },
  waBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#16A34A',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  waBtnFull: { width: '100%' },
  waBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },

  /* Main Body */
  mainBody: { paddingHorizontal: 18, paddingVertical: 22, gap: 24 },
  mainBodyWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 28 },
  colSection: { gap: 14 },
  colBrandWide: { flex: 1.2 },
  colFlex: { flex: 1 },

  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start' },
  badgeRing: {
    width: 44,
    height: 44,
    borderRadius: 13,
    padding: 2,
    backgroundColor: BLUE,
    borderWidth: 1.5,
    borderColor: AMBER,
  },
  badgeRingSm: {
    width: 34,
    height: 34,
    borderRadius: 10,
    padding: 2,
    backgroundColor: BLUE,
    borderWidth: 1,
    borderColor: AMBER,
  },
  badgeFace: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
    padding: 4,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  logoImg: { width: '100%', height: '100%' },
  brandName: { fontSize: 20, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.3 },
  brandNameSm: { fontSize: 15, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.2 },
  brandSubRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  brandDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: AMBER },
  brandSub: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, color: '#FBBF24' },
  brandSubSm: { fontSize: 10, fontWeight: '700', letterSpacing: 0.6, color: '#FBBF24' },

  desc: { fontSize: 13, lineHeight: 20, color: '#9CA3AF' },
  contactList: { gap: 8 },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start' },
  contactText: { fontSize: 13, color: '#D1D5DB' },
  contactMuted: { fontSize: 13, color: '#9CA3AF' },
  chip: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  socialRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chipBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },

  colHeading: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickPill: {
    width: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  quickPillText: { fontSize: 13, color: '#D1D5DB', fontWeight: '500' },

  /* Store hours */
  hoursHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  hoursTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusOpen: { backgroundColor: 'rgba(34,197,94,0.12)', borderColor: 'rgba(34,197,94,0.3)' },
  statusClosed: { backgroundColor: 'rgba(239,68,68,0.12)', borderColor: 'rgba(239,68,68,0.3)' },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: '700' },

  daysRow: { flexDirection: 'row', gap: 6 },
  dayCol: { flex: 1, alignItems: 'center', gap: 5 },
  dayLabel: { fontSize: 10, fontWeight: '600' },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  dayOpen: { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.1)' },
  dayClosed: { backgroundColor: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.06)' },
  dayTodayOpen: { backgroundColor: BLUE, borderColor: '#93C5FD' },
  dayTodayClosed: { backgroundColor: 'rgba(239,68,68,0.16)', borderColor: 'rgba(239,68,68,0.45)' },
  dayMark: { fontSize: 11, fontWeight: '700' },

  hoursCard: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  hoursCardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hoursLabel: { fontSize: 12, color: '#9CA3AF' },
  hoursValue: { fontSize: 12, color: '#FFFFFF', fontWeight: '600' },
  hoursClosedText: { fontSize: 12, color: '#F87171', fontWeight: '600' },
  hoursDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },

  /* Bottom bar */
  bottomBar: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 10,
    alignItems: 'center',
  },
  bottomBarWide: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  copyText: { fontSize: 12, color: '#6B7280', textAlign: 'center' },
  devRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  devText: { fontSize: 12, color: '#6B7280' },
  devName: { color: '#D1D5DB', fontWeight: '600' },
});
