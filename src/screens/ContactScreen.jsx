// src/screens/ContactScreen.jsx
import React, { useEffect, useRef, useState } from 'react';
import {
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
  ChevronRight,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Send,
  ShoppingBag,
} from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useAppAlert } from '@/context/AlertContext';
import { useAuth } from '@/context/AuthContext';
import Footer from '@/components/Footer';
import Reveal from '@/components/Reveal';

const BLUE = '#2563EB';
const GREEN = '#16A34A';

const STORE_PHONE = '917004335880';
const STORE_PHONE_DISPLAY = '+91 70043 35880';
const STORE_EMAIL = 'skoolboxgumla@gmail.com';
const MAPS_URL = 'https://maps.google.com/?q=Gumla,Jharkhand,India';

const TOPICS = ['Size & Fitting', 'Order Help', 'Bulk / School Inquiry', 'Other'];

const WhatsAppSvg = ({ size = 18, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </Svg>
);

const openUrl = async (url, showAlert) => {
  try {
    await Linking.openURL(url);
  } catch {
    showAlert({
      title: 'Unable to open',
      message: 'Could not launch the requested app on this device.',
      tone: 'warning',
      confirmLabel: 'OK',
    });
  }
};

export default function ContactScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const { showAlert } = useAppAlert();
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
    openUrl(`https://wa.me/${STORE_PHONE}?text=${text}`, showAlert);
  };

  const handleSendEmail = () => {
    if (!message.trim()) {
      setError('Please enter your question or message first.');
      return;
    }
    setError('');
    const subject = encodeURIComponent(`[Skool Box] ${topic}`);
    const body = encodeURIComponent(buildComposedText());
    openUrl(`mailto:${STORE_EMAIL}?subject=${subject}&body=${body}`, showAlert);
  };

  return (
    <View style={styles.page}>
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
              <Text style={styles.title}>We're here to help</Text>
              <Text style={styles.subtitle}>
                Ask about sizes, delivery or bulk orders in Gumla.
              </Text>
            </View>
          </Reveal>

          {/* Direct Contact Channels */}
          <Reveal delay={60}>
            <View style={styles.channels}>
              {[
                {
                  title: 'WhatsApp',
                  sub: 'Fastest reply',
                  Icon: MessageCircle,
                  url: `https://wa.me/${STORE_PHONE}?text=${encodeURIComponent(
                    'Hi! I have a question about Skool Box Store.',
                  )}`,
                },
                { title: 'Call store', sub: STORE_PHONE_DISPLAY, Icon: Phone, url: `tel:+${STORE_PHONE}` },
                { title: 'Email us', sub: STORE_EMAIL, Icon: Mail, url: `mailto:${STORE_EMAIL}` },
              ].map(({ title, sub, Icon, url }, i) => (
                <Pressable
                  key={title}
                  onPress={() => openUrl(url, showAlert)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.channelRow, i > 0 && styles.divider, pressed && styles.pressed]}
                >
                  <View style={styles.channelIcon}>
                    <Icon size={18} color={BLUE} />
                  </View>
                  <View style={styles.flex1}>
                    <Text style={styles.channelTitle}>{title}</Text>
                    <Text style={styles.channelSub} numberOfLines={1}>{sub}</Text>
                  </View>
                  <ChevronRight size={16} color="#9CA3AF" />
                </Pressable>
              ))}
            </View>
          </Reveal>

          {/* Send Message Card */}
          <Reveal delay={120}>
            <View style={styles.glassCard}>
              <View>
                <Text style={styles.sectionTitle}>Send a message</Text>
                <Text style={styles.sectionSub}>Opens pre-filled in WhatsApp or email</Text>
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
                  <Send size={14} color={BLUE} />
                  <Text style={styles.blueOutlineText}>Send via Email</Text>
                </Pressable>
              </View>
            </View>
          </Reveal>

          {/* Store Location + Hours */}
          <Reveal delay={180}>
            <View style={[styles.infoSplit, isWide && styles.infoSplitWide]}>
              <View style={[styles.glassCard, isWide && styles.flex1]}>
                <Text style={styles.sectionTitle}>Store address</Text>
                <Text style={styles.addrMain}>Skool Box Store</Text>
                <Text style={styles.addrSub}>
                  Gumla, Jharkhand, India{'\n'}Serving schools across the Gumla district.
                </Text>
                <Pressable
                  onPress={() => openUrl(MAPS_URL, showAlert)}
                  style={({ pressed }) => [styles.mapsBtn, pressed && styles.pressed]}
                >
                  <MapPin size={14} color={BLUE} />
                  <Text style={styles.mapsBtnText}>Open in Maps</Text>
                </Pressable>
              </View>

              <View style={[styles.glassCard, isWide && styles.flex1]}>
                <View style={styles.hoursTop}>
                  <View style={styles.hoursTitle}>
                    <Clock size={16} color={BLUE} />
                    <Text style={styles.sectionTitle}>Store hours</Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      isOpenNow ? styles.statusBadgeOpen : styles.statusBadgeClosed,
                    ]}
                  >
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

                <View>
                  <View style={[styles.hoursRow, dayIndex !== 0 && styles.today]}>
                    <Text style={styles.hoursDayLabel}>Monday – Saturday</Text>
                    <Text style={styles.hoursTimeVal}>9 AM – 6 PM</Text>
                  </View>
                  <View style={[styles.hoursRow, dayIndex === 0 && styles.today]}>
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

const row = { flexDirection: 'row', alignItems: 'center' };
const center = { alignItems: 'center', justifyContent: 'center' };
const button = { ...row, justifyContent: 'center', gap: 8, minHeight: 46, paddingHorizontal: 20, borderRadius: 999 };
const card = { borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7' };

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  pressed: { opacity: 0.7 },
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollOuter: { flexGrow: 1 },
  scrollContent: { flex: 1, width: '100%', maxWidth: 1040, alignSelf: 'center', padding: 16, gap: 12 },

  headerBlock: { gap: 4 },
  title: { fontSize: 24, fontWeight: '800', color: '#111827', letterSpacing: -0.4 },
  subtitle: { fontSize: 13, color: '#6B7280' },

  channels: { ...card, paddingHorizontal: 14 },
  channelRow: { ...row, gap: 12, minHeight: 64 },
  divider: { borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  channelIcon: { ...center, width: 38, height: 38, borderRadius: 12, backgroundColor: '#EFF6FF' },
  channelTitle: { fontSize: 14, fontWeight: '600', color: '#111827' },
  channelSub: { marginTop: 1, fontSize: 12, color: '#6B7280' },

  glassCard: { ...card, padding: 16, gap: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#111827', letterSpacing: -0.3 },
  sectionSub: { marginTop: 2, fontSize: 12, color: '#6B7280' },

  label: { fontSize: 12, fontWeight: '600', color: '#374151' },
  topicsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  topicChip: { ...center, minHeight: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#F1F5F9' },
  topicChipActive: { backgroundColor: BLUE },
  topicText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  topicTextActive: { color: '#FFFFFF' },

  inputsRow: { gap: 12 },
  inputsRowWide: { flexDirection: 'row' },
  fieldGroup: { gap: 6 },
  input: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', fontSize: 14, color: '#111827' },
  textArea: { minHeight: 96 },
  errorText: { fontSize: 12, fontWeight: '600', color: '#DC2626' },

  sendActions: { gap: 8 },
  sendActionsWide: { flexDirection: 'row' },
  waPrimaryBtn: { ...button, flexGrow: 1, backgroundColor: GREEN },
  btnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  blueOutlineBtn: { ...button, flexGrow: 1, backgroundColor: '#EFF6FF' },
  blueOutlineText: { fontSize: 14, fontWeight: '700', color: BLUE },

  infoSplit: { gap: 12 },
  infoSplitWide: { flexDirection: 'row' },
  addrMain: { fontSize: 14, fontWeight: '600', color: '#111827' },
  addrSub: { marginTop: -8, fontSize: 13, lineHeight: 20, color: '#6B7280' },
  mapsBtn: { ...button, minHeight: 40, alignSelf: 'flex-start', backgroundColor: '#EFF6FF' },
  mapsBtnText: { fontSize: 13, fontWeight: '700', color: BLUE },

  hoursTop: { ...row, justifyContent: 'space-between', gap: 8 },
  hoursTitle: { ...row, gap: 8 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  statusBadgeOpen: { backgroundColor: '#F0FDF4' },
  statusBadgeClosed: { backgroundColor: '#FEF2F2' },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 10, borderRadius: 10 },
  today: { backgroundColor: '#EFF6FF' },
  hoursDayLabel: { fontSize: 13, color: '#4B5563' },
  hoursTimeVal: { fontSize: 13, fontWeight: '700', color: '#111827' },
  hoursClosedVal: { fontSize: 13, fontWeight: '700', color: '#B91C1C' },

  shortcutsRow: { flexDirection: 'row', gap: 8 },
  shortcutCard: { ...card, ...row, justifyContent: 'center', flex: 1, gap: 8, minHeight: 48 },
  shortcutText: { fontSize: 13, fontWeight: '600', color: '#374151' },
});