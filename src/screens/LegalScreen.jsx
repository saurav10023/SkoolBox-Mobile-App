// src/screens/LegalScreen.jsx
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  FileText,
  Mail,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import { useAppAlert } from '@/context/AlertContext';
import { useAuth } from '@/context/AuthContext';
import WhatsAppIcon from '@/components/WhatsappIcon';
import {
  LEGAL_LAST_UPDATED,
  PRIVACY_SECTIONS,
  SUPPORT_EMAIL,
  TERMS_SECTIONS,
  promptDeleteAccountViaWhatsApp,
} from '@/utils/legal';

const BLUE = '#2563EB';

export default function LegalScreen() {
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showAlert } = useAppAlert();

  const initialTab = route.params?.tab === 'terms' ? 'terms' : 'privacy';
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    if (route.params?.tab === 'terms' || route.params?.tab === 'privacy') {
      setActiveTab(route.params.tab);
    }
  }, [route.params?.tab]);

  const sections = activeTab === 'privacy' ? PRIVACY_SECTIONS : TERMS_SECTIONS;

  const handleRequestDeletion = () => {
    promptDeleteAccountViaWhatsApp({ user, showAlert });
  };

  const handleEmailSupport = async () => {
    const subject = encodeURIComponent(
      activeTab === 'privacy' ? '[Skool Box] Privacy Inquiry' : '[Skool Box] Terms Inquiry',
    );
    try {
      await Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}`);
    } catch {
      showAlert({
        title: 'Unable to open email',
        message: `You can reach us directly at ${SUPPORT_EMAIL}.`,
        tone: 'info',
        confirmLabel: 'OK',
      });
    }
  };

  return (
    <View style={styles.page}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.segTrack} accessibilityRole="tablist">
          {[
            { key: 'privacy', label: 'Privacy Policy', Icon: ShieldCheck },
            { key: 'terms', label: 'Terms of Service', Icon: FileText },
          ].map(({ key, label, Icon }) => {
            const active = activeTab === key;
            return (
              <Pressable
                key={key}
                onPress={() => setActiveTab(key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.segBtn, active && styles.segBtnActive]}
              >
                <Icon size={15} color={active ? BLUE : '#6B7280'} />
                <Text style={[styles.segText, active && styles.segTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.headerCard}>
          <View style={styles.headerIcon}>
            {activeTab === 'privacy' ? (
              <ShieldCheck size={20} color={BLUE} />
            ) : (
              <FileText size={20} color={BLUE} />
            )}
          </View>
          <View style={styles.flex1}>
            <Text style={styles.docTitle}>
              {activeTab === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
            </Text>
            <Text style={styles.docMeta}>
              Skool Box Store · Last updated {LEGAL_LAST_UPDATED}
            </Text>
          </View>
        </View>

        <View style={styles.sectionsCard}>
          {sections.map((section, idx) => (
            <View
              key={section.title}
              style={[styles.sectionBlock, idx > 0 && styles.sectionBorder]}
            >
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionBody}>{section.body}</Text>
            </View>
          ))}
        </View>

        <View style={styles.deleteCard}>
          <View style={styles.deleteHeader}>
            <View style={styles.deleteIconBox}>
              <Trash2 size={18} color="#B91C1C" />
            </View>
            <View style={styles.flex1}>
              <Text style={styles.deleteTitle}>Account & Data Deletion</Text>
              <Text style={styles.deleteSub}>
                Request permanent deletion of your Skool Box account and personal information via WhatsApp.
              </Text>
            </View>
          </View>

          <Pressable
            onPress={handleRequestDeletion}
            accessibilityRole="button"
            accessibilityLabel="Delete account request via WhatsApp"
            style={({ pressed }) => [styles.waDeleteBtn, pressed && styles.pressed]}
          >
            <WhatsAppIcon size={16} color="#FFFFFF" />
            <Text style={styles.waDeleteBtnText}>Request Account Deletion on WhatsApp</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={handleEmailSupport}
          accessibilityRole="button"
          style={({ pressed }) => [styles.emailRow, pressed && styles.pressed]}
        >
          <Mail size={15} color={BLUE} />
          <Text style={styles.emailText}>Questions? Contact {SUPPORT_EMAIL}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollContent: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    padding: 16,
    gap: 12,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },

  segTrack: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    backgroundColor: '#EEF2F7',
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    paddingHorizontal: 8,
    borderRadius: 999,
  },
  segBtnActive: {
    backgroundColor: '#FFFFFF',
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  segText: { fontSize: 13, fontWeight: '600', color: '#6B7280' },
  segTextActive: { color: BLUE, fontWeight: '700' },

  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEF2F7',
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docTitle: { fontSize: 18, fontWeight: '800', color: '#111827', letterSpacing: -0.3 },
  docMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },

  sectionsCard: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEF2F7',
    overflow: 'hidden',
  },
  sectionBlock: { padding: 16, gap: 6 },
  sectionBorder: { borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  sectionBody: { fontSize: 13, lineHeight: 20, color: '#4B5563' },

  deleteCard: {
    padding: 16,
    gap: 12,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  deleteHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  deleteIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  deleteSub: { fontSize: 12, lineHeight: 18, color: '#6B7280', marginTop: 2 },
  waDeleteBtn: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: '#DC2626',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  waDeleteBtnText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },

  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
  },
  emailText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '600',
    color: BLUE,
    textAlign: 'center',
  },
});
