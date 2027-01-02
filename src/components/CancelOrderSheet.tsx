import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppConfig } from '../context/AppConfigContext';
import {
  checkRefundDetails,
  EMPTY_REFUND_DETAILS,
  RefundDetails,
  RefundDetailsForm,
  refundDetailsPayload,
} from './RefundDetailsForm';

/** Same list as the website (resources/themes/quick_commerce/.../order cancel window). */
export const CANCEL_REASONS = [
  'I want to change the delivery address',
  'I want to add or remove items',
  'Delivery is taking too long',
  'I ordered by mistake',
  'I found a better price elsewhere',
  'I want to change the payment method',
] as const;
const OTHER = 'Other';

type Props = {
  visible: boolean;
  orderId: number;
  submitting: boolean;
  onClose: () => void;
  /** the order was paid online: ask where to send the refund (UPI or bank) */
  needsRefund?: boolean;
  /** e.g. "₹755.00" */
  refundAmountText?: string;
  /** called only after the customer picked a reason AND confirmed on the second screen */
  onConfirm: (reason: string, refund?: Record<string, string>) => void;
};

/**
 * Two-step cancel (like Flipkart): 1) why do you want to cancel? (a reason is required, "Other" needs
 * a few words), 2) a final "are you sure" screen where keeping the order is the big button.
 */
export const CancelOrderSheet: React.FC<Props> = ({
  visible,
  orderId,
  submitting,
  needsRefund,
  refundAmountText,
  onClose,
  onConfirm,
}) => {
  const { theme } = useAppConfig();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<1 | 2>(1);
  const [choice, setChoice] = useState<string | null>(null);
  const [otherText, setOtherText] = useState('');
  const [refund, setRefund] = useState<RefundDetails>(EMPTY_REFUND_DETAILS);
  const [refundError, setRefundError] = useState('');

  useEffect(() => {
    if (visible) {
      setStep(1);
      setChoice(null);
      setOtherText('');
      setRefund(EMPTY_REFUND_DETAILS);
      setRefundError('');
    }
  }, [visible]);

  const reason = choice === OTHER ? otherText.trim() : choice || '';
  const canContinue = choice !== null && (choice !== OTHER || otherText.trim().length >= 5);

  const radio = (label: string) => {
    const on = choice === label;
    return (
      <TouchableOpacity
        key={label}
        onPress={() => setChoice(label)}
        activeOpacity={0.8}
        style={[styles.reason, { borderColor: on ? theme.primary : theme.border, backgroundColor: theme.surface }]}
      >
        <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? theme.primary : theme.textMuted} />
        <Text style={[styles.reasonText, { color: theme.text }]}>
          {label === OTHER ? 'Other (write your reason)' : label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.wrap, { backgroundColor: theme.background, paddingTop: insets.top + 8 }]}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={step === 2 ? () => setStep(1) : onClose} hitSlop={12}>
              <Ionicons name={step === 2 ? 'arrow-back' : 'close'} size={24} color={theme.text} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: theme.text }]}>
              {step === 1 ? 'Cancel order' : 'Confirm cancellation'}
            </Text>
            <Text style={[styles.stepText, { color: theme.textMuted }]}>Step {step} of 2</Text>
          </View>

          {step === 1 ? (
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              <Text style={[styles.title, { color: theme.text }]}>Why do you want to cancel?</Text>
              <Text style={[styles.sub, { color: theme.textMuted }]}>
                Please tell us the reason for cancelling order #{orderId}. It helps us serve you better.
              </Text>
              {CANCEL_REASONS.map(radio)}
              {radio(OTHER)}
              {choice === OTHER ? (
                <TextInput
                  value={otherText}
                  onChangeText={setOtherText}
                  placeholder="Write your reason (at least 5 letters)"
                  placeholderTextColor={theme.textMuted}
                  multiline
                  maxLength={180}
                  autoFocus
                  style={[styles.other, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface }]}
                />
              ) : null}
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              <View style={[styles.keepCard, { backgroundColor: theme.primaryLight }]}>
                <Ionicons name="bicycle" size={34} color={theme.primary} />
                <Text style={[styles.keepTitle, { color: theme.text }]}>Your order is on its way to being packed!</Text>
                <Text style={[styles.sub, { color: theme.textMuted, textAlign: 'center' }]}>
                  If you cancel now, you will have to place the order again and prices or stock may change.
                </Text>
              </View>
              {choice === 'I want to change the delivery address' || choice === 'I want to add or remove items' ? (
                <View style={[styles.tip, { borderColor: theme.border, backgroundColor: theme.surface }]}>
                  <Ionicons name="call-outline" size={18} color={theme.primary} />
                  <Text style={[styles.tipText, { color: theme.text }]}>
                    Tip: contact MM Bazar support from the Account page. We may be able to change this order
                    without cancelling it.
                  </Text>
                </View>
              ) : null}
              <Text style={[styles.reasonLabel, { color: theme.textMuted }]}>Your reason</Text>
              <Text style={[styles.reasonValue, { color: theme.text }]}>{reason}</Text>
              {needsRefund ? (
                <View style={{ marginTop: 10 }}>
                  <RefundDetailsForm
                    value={refund}
                    onChange={(v) => {
                      setRefund(v);
                      setRefundError('');
                    }}
                    amountText={refundAmountText}
                    error={refundError}
                  />
                </View>
              ) : null}
            </ScrollView>
          )}

          <View style={[styles.footer, { borderTopColor: theme.border, paddingBottom: insets.bottom + 12, backgroundColor: theme.surface }]}>
            {step === 1 ? (
              <>
                <TouchableOpacity
                  disabled={!canContinue}
                  onPress={() => setStep(2)}
                  style={[styles.secondaryBtn, { borderColor: canContinue ? '#DC2626' : theme.border }]}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.secondaryText, { color: canContinue ? '#DC2626' : theme.textMuted }]}>Continue</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={onClose} style={[styles.primaryBtn, { backgroundColor: theme.primary }]} activeOpacity={0.85}>
                  <Text style={styles.primaryText}>Keep my order</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <TouchableOpacity onPress={onClose} style={[styles.primaryBtn, { backgroundColor: theme.primary }]} activeOpacity={0.85}>
                  <Text style={styles.primaryText}>Don't cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={submitting}
                  onPress={() => {
                    if (!needsRefund) return onConfirm(reason);
                    const error = checkRefundDetails(refund);
                    setRefundError(error);
                    if (!error) onConfirm(reason, refundDetailsPayload(refund));
                  }}
                  style={styles.linkBtn}
                  activeOpacity={0.7}
                >
                  {submitting ? (
                    <ActivityIndicator color="#DC2626" />
                  ) : (
                    <Text style={styles.linkText}>Yes, cancel this order</Text>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '800' },
  stepText: { fontSize: 12, fontWeight: '600' },
  body: { padding: 16, gap: 10 },
  title: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 13, lineHeight: 19, marginBottom: 4 },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  reasonText: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  other: { minHeight: 84, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 14, textAlignVertical: 'top' },
  keepCard: { borderRadius: 16, padding: 18, alignItems: 'center', gap: 8 },
  keepTitle: { fontSize: 17, fontWeight: '800', textAlign: 'center' },
  tip: { flexDirection: 'row', gap: 10, borderWidth: 1, borderRadius: 12, padding: 12, alignItems: 'flex-start' },
  tipText: { fontSize: 13, lineHeight: 19, flexShrink: 1 },
  reasonLabel: { fontSize: 12, fontWeight: '700', marginTop: 8 },
  reasonValue: { fontSize: 14, fontWeight: '600' },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  primaryBtn: { height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  secondaryBtn: { height: 46, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 15, fontWeight: '700' },
  linkBtn: { height: 40, alignItems: 'center', justifyContent: 'center' },
  linkText: { color: '#DC2626', fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
});
