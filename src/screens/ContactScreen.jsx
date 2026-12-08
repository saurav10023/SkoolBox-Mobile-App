// src/screens/ContactScreen.jsx
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Send,
  ShoppingBag,
  Sparkles,
} from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useAuth } from '@/context/AuthContext';
import Footer from '@/components/Footer';
import Reveal from '@/components/Reveal';

const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';
const GREEN = '#16A34A';

const STORE_PHONE = '917004335880';
const STORE_PHONE_DISPLAY = '+91 70043 35880';
const STORE_EMAIL = 'skoolboxgumla@gmail.com';
const MAPS_URL = 'https://maps.google.com/?q=Gumla,Jharkhand,India';

const TOPICS = ['Size & Fitting', 'Order Help', 'Bulk / School Inquiry', 'Other'];

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const STORE_HOURS = [1, 2, 3, 4, 5, 6, 0].map(i => ({
  day: DAYS[i],
  index: i,
  open: i !== 0,
}));

const WhatsAppSvg = ({ size = 18, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </Svg>
);

const openUrl = async url => {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Unable to open', 'Could not launch the requested app on this device.');
  }
};

export default function ContactScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const scrollRef = useRef(null);

  const [topic, setTopic] = useState(TOPICS[0]);
  const [name, setName] = useState(user?.username || '');
  const [phone, setPhone] = useState(user?.mobileNumber || '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  const dayIndex = now.getDay();
  const isOpenNow = dayIndex !== 0 && now.getHours() >= 9 && now.getHours() < 18;
  const isWide = width >= 720;

  const buildComposedText = () => {
    const sender = name.trim() || user?.username || 'Customer';
    const contactPhone = phone.trim() || user?.mobileNumber || '';
    return [
      `Topic: ${topic}`,
      `Name: ${sender}`,
      contactPhone ? `Phone: ${contactPhone}` : null,
      '',
      message.trim(),
    ]
      .filter(line => line !== null)
      .join('\n');
  };

  const handleSendWhatsApp = () => {
    if (!message.trim()) {
      setError('Please enter your question or message first.');
      return;
    }
    setError('');
    const text = encodeURIComponent(buildComposedText());
    openUrl(`https://wa.me/${STORE_PHONE}?text=${text}`);
  };

  const handleSendEmail = () => {
    if (!message.trim()) {
      setError('Please enter your question or message first.');
      return;
    }
    setError('');
    const subject = encodeURIComponent(`[Skool Box] ${topic}`);
    const body = encodeURIComponent(buildComposedText());
    openUrl(`mailto:${STORE_EMAIL}?subject=${subject}&body=${body}`);
  };

  return (
    <View style={styles.page}>
      <View style={[styles.blob, styles.blob1]} pointerEvents="none" />
      <View style={[styles.blob, styles.blob2]} pointerEvents="none" />

      <KeyboardAvoidingView behavior="padding" style={styles.flex1}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollOuter}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        <View style={styles.scrollContent}>
          {/* Header */}
          <Reveal>
            <View style={styles.headerBlock}>
              <View style={styles.pill}>
                <Sparkles size={12} color={BLUE} />
                <Text style={styles.pillText}>Contact Us</Text>
              </View>
              <Text style={styles.title}>We're here to help</Text>
              <Text style={styles.subtitle}>
                Questions about school uniform sizes, delivery, or bulk orders in Gumla? Reach us
                instantly.
              </Text>
            </View>
          </Reveal>

          {/* Direct Contact Channels */}
          <Reveal delay={60}>
            <View style={[styles.channelsGrid, isWide && styles.channelsGridWide]}>
              <Pressable
                onPress={() =>
                  openUrl(
                    `https://wa.me/${STORE_PHONE}?text=${encodeURIComponent(
                      'Hi! I have a question about Skool Box Store.',
                    )}`,
                  )
                }
                style={({ pressed }) => [
                  styles.channelCard,
                  styles.channelWa,
                  isWide && styles.flex1,
                  pressed && styles.pressed,
                ]}
              >
                <View style={[styles.channelIcon, { backgroundColor: GREEN }]}>
                  <WhatsAppSvg size={18} color="#fff" />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.channelTitle}>WhatsApp Support</Text>
                  <Text style={styles.channelSub}>Fastest reply · Tap to chat</Text>
                </View>
                <ExternalLink size={14} color={GREEN} />
              </Pressable>

              <Pressable
                onPress={() => openUrl(`tel:+${STORE_PHONE}`)}
                style={({ pressed }) => [
                  styles.channelCard,
                  isWide && styles.flex1,
                  pressed && styles.pressed,
                ]}
              >
                <View style={[styles.channelIcon, { backgroundColor: BLUE }]}>
                  <Phone size={16} color="#fff" />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.channelTitle}>Call Store</Text>
                  <Text style={styles.channelSub}>{STORE_PHONE_DISPLAY}</Text>
                </View>
                <ExternalLink size={14} color={BLUE} />
              </Pressable>

              <Pressable
                onPress={() => openUrl(`mailto:${STORE_EMAIL}`)}
                style={({ pressed }) => [
                  styles.channelCard,
                  isWide && styles.flex1,
                  pressed && styles.pressed,
                ]}
              >
                <View style={[styles.channelIcon, { backgroundColor: BLUE_DARK }]}>
                  <Mail size={16} color="#fff" />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.channelTitle}>Email Us</Text>
                  <Text style={styles.channelSub} numberOfLines={1}>
                    {STORE_EMAIL}
                  </Text>
                </View>
                <ExternalLink size={14} color={BLUE} />
              </Pressable>
            </View>
          </Reveal>

          {/* Send Message Card */}
          <Reveal delay={120}>
            <View style={styles.glassCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.iconChipSm}>
                  <MessageCircle size={15} color={BLUE} />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.sectionTitle}>Send a Message</Text>
                  <Text style={styles.sectionSub}>Opens pre-filled in WhatsApp or Email</Text>
                </View>
              </View>

              <Text style={styles.label}>Topic</Text>
              <View style={styles.topicsWrap}>
                {TOPICS.map(item => {
                  const active = topic === item;
                  return (
                    <Pressable
                      key={item}
                      onPress={() => setTopic(item)}
                      style={[styles.topicChip, active && styles.topicChipActive]}
                    >
                      <Text style={[styles.topicText, active && styles.topicTextActive]}>
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={[styles.inputsRow, isWide && styles.inputsRowWide]}>
                <View style={[styles.fieldGroup, isWide && styles.flex1]}>
                  <Text style={styles.label}>Your Name</Text>
                  <TextInput
                    style={styles.input}
                    value={name}
                    onChangeText={setName}
                    placeholder="Enter your name"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
                <View style={[styles.fieldGroup, isWide && styles.flex1]}>
                  <Text style={styles.label}>Phone / Order # (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="e.g. 9876543210 or #SB102"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Message *</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={message}
                  onChangeText={val => {
                    setMessage(val);
                    if (error) setError('');
                  }}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  placeholder="Tell us what you need help with (school name, uniform size, order issue...)"
                  placeholderTextColor="#9CA3AF"
                />
              </View>

              {!!error && <Text style={styles.errorText}>{error}</Text>}

              <View style={[styles.sendActions, isWide && styles.sendActionsWide]}>
                <Pressable
                  onPress={handleSendWhatsApp}
                  style={({ pressed }) => [styles.waPrimaryBtn, pressed && styles.pressed]}
                >
                  <WhatsAppSvg size={15} color="#fff" />
                  <Text style={styles.btnText}>Send on WhatsApp</Text>
                </Pressable>
                <Pressable
                  onPress={handleSendEmail}
                  style={({ pressed }) => [styles.blueOutlineBtn, pressed && styles.pressed]}
                >
                  <Send size={14} color={BLUE_DARK} />
                  <Text style={styles.blueOutlineText}>Send via Email</Text>
                </Pressable>
              </View>
            </View>
          </Reveal>

          {/* Store Location + Hours */}
          <Reveal delay={180}>
            <View style={[styles.infoSplit, isWide && styles.infoSplitWide]}>
              <View style={[styles.glassCard, isWide && styles.flex1]}>
                <View style={styles.sectionHeader}>
                  <View style={styles.iconChipSm}>
                    <MapPin size={15} color={BLUE} />
                  </View>
                  <Text style={styles.sectionTitle}>Store Address</Text>
                </View>
                <Text style={styles.addrMain}>Skool Box Store</Text>
                <Text style={styles.addrSub}>
                  Gumla, Jharkhand, India{'\n'}Serving schools across the Gumla district.
                </Text>
                <Pressable
                  onPress={() => openUrl(MAPS_URL)}
                  style={({ pressed }) => [styles.mapsBtn, pressed && styles.pressed]}
                >
                  <MapPin size={13} color={BLUE_DARK} />
                  <Text style={styles.mapsBtnText}>Open in Maps</Text>
                </Pressable>
              </View>

              <View style={[styles.glassCard, isWide && styles.flex1]}>
                <View style={styles.hoursTop}>
                  <View style={styles.sectionHeader}>
                    <View style={styles.iconChipSm}>
                      <Clock size={15} color={BLUE} />
                    </View>
                    <Text style={styles.sectionTitle}>Store Hours</Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      isOpenNow ? styles.statusBadgeOpen : styles.statusBadgeClosed,
                    ]}
                  >
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: isOpenNow ? GREEN : '#DC2626' },
                      ]}
                    />
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: isOpenNow ? '#15803D' : '#B91C1C' },
                      ]}
                    >
                      {isOpenNow ? 'Open now' : 'Closed now'}
                    </Text>
                  </View>
                </View>

                <View style={styles.daysGrid}>
                  {STORE_HOURS.map(({ day, index, open }) => {
                    const isToday = index === dayIndex;
                    return (
                      <View key={day} style={styles.dayItem}>
                        <Text
                          style={[
                            styles.dayName,
                            { color: isToday ? BLUE : '#6B7280' },
                          ]}
                        >
                          {day}
                        </Text>
                        <View
                          style={[
                            styles.dayPill,
                            open ? styles.dayPillOpen : styles.dayPillClosed,
                            isToday && styles.dayPillToday,
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayPillText,
                              {
                                color: isToday ? '#fff' : open ? BLUE_DARK : '#9CA3AF',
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

                <View style={styles.hoursTable}>
                  <View style={styles.hoursRow}>
                    <Text style={styles.hoursDayLabel}>Mon – Sat</Text>
                    <Text style={styles.hoursTimeVal}>9:00 AM – 6:00 PM</Text>
                  </View>
                  <View style={styles.hoursRow}>
                    <Text style={styles.hoursDayLabel}>Sunday</Text>
                    <Text style={styles.hoursClosedVal}>Closed</Text>
                  </View>
                </View>
              </View>
            </View>
          </Reveal>

          {/* Helpful Shortcuts */}
          <Reveal delay={220}>
            <View style={styles.shortcutsRow}>
              <Pressable
                onPress={() => navigation.navigate('Catalog')}
                style={({ pressed }) => [styles.shortcutCard, pressed && styles.pressed]}
              >
                <ShoppingBag size={16} color={BLUE} />
                <Text style={styles.shortcutText}>Browse Products</Text>
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate('Profile')}
                style={({ pressed }) => [styles.shortcutCard, pressed && styles.pressed]}
              >
                <Package size={16} color={BLUE} />
                <Text style={styles.shortcutText}>My Orders</Text>
              </Pressable>
            </View>
          </Reveal>
        </View>

        <Footer
          variant="compact"
          onBackToTop={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
        />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  pressed: { opacity: 0.8 },
  page: { flex: 1, backgroundColor: '#EFF6FF' },
  blob: { position: 'absolute', borderRadius: 999 },
  blob1: {
    width: 300,
    height: 300,
    top: -110,
    right: -90,
    backgroundColor: 'rgba(37,99,235,0.13)',
  },
  blob2: {
    width: 260,
    height: 260,
    bottom: 100,
    left: -90,
    backgroundColor: 'rgba(245,158,11,0.1)',
  },
  scrollOuter: { flexGrow: 1 },
  scrollContent: {
    flex: 1,
    maxWidth: 1040,
    width: '100%',
    alignSelf: 'center',
    padding: 16,
    paddingBottom: 24,
    gap: 16,
  },

  headerBlock: { gap: 6 },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  pillText: { fontSize: 12, fontWeight: '700', color: BLUE_DARK },
  title: { fontSize: 26, fontWeight: '900', color: '#111827' },
  subtitle: { fontSize: 13, lineHeight: 20, color: '#6B7280' },

  channelsGrid: { gap: 10 },
  channelsGridWide: { flexDirection: 'row' },
  channelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.86)',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  channelWa: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  channelIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelTitle: { fontSize: 14, fontWeight: '800', color: '#111827' },
  channelSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },

  glassCard: {
    borderRadius: 22,
    padding: 18,
    backgroundColor: 'rgba(255,255,255,0.86)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    gap: 12,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconChipSm: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#111827' },
  sectionSub: { fontSize: 12, color: '#6B7280', marginTop: 1 },

  label: { fontSize: 12, fontWeight: '700', color: '#374151' },
  topicsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  topicChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  topicChipActive: { backgroundColor: BLUE, borderColor: BLUE },
  topicText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  topicTextActive: { color: '#FFFFFF' },

  inputsRow: { gap: 10 },
  inputsRowWide: { flexDirection: 'row', gap: 12 },
  fieldGroup: { gap: 5 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    backgroundColor: '#F8FAFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1F2937',
  },
  textArea: { minHeight: 96, paddingTop: 10 },
  errorText: { fontSize: 12, fontWeight: '600', color: '#DC2626' },

  sendActions: { gap: 10 },
  sendActionsWide: { flexDirection: 'row' },
  waPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: GREEN,
  },
  btnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  blueOutlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  blueOutlineText: { fontSize: 14, fontWeight: '700', color: BLUE_DARK },

  infoSplit: { gap: 16 },
  infoSplitWide: { flexDirection: 'row', gap: 16 },
  addrMain: { fontSize: 15, fontWeight: '800', color: '#111827' },
  addrSub: { fontSize: 13, lineHeight: 20, color: '#4B5563' },
  mapsBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  mapsBtnText: { fontSize: 12, fontWeight: '700', color: BLUE_DARK },

  hoursTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeOpen: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  statusBadgeClosed: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },

  daysGrid: { flexDirection: 'row', gap: 6 },
  dayItem: { flex: 1, alignItems: 'center', gap: 4 },
  dayName: { fontSize: 10, fontWeight: '700' },
  dayPill: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  dayPillOpen: { backgroundColor: '#EFF6FF', borderColor: '#DBEAFE' },
  dayPillClosed: { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB' },
  dayPillToday: { backgroundColor: BLUE, borderColor: BLUE_DARK },
  dayPillText: { fontSize: 11, fontWeight: '800' },

  hoursTable: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    gap: 6,
  },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between' },
  hoursDayLabel: { fontSize: 12, color: '#6B7280' },
  hoursTimeVal: { fontSize: 12, fontWeight: '700', color: '#111827' },
  hoursClosedVal: { fontSize: 12, fontWeight: '700', color: '#DC2626' },

  shortcutsRow: { flexDirection: 'row', gap: 10 },
  shortcutCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  shortcutText: { fontSize: 13, fontWeight: '700', color: BLUE_DARK },
});
