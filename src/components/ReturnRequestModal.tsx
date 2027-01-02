import React, { useEffect, useState } from 'react';
import {
  checkRefundDetails,
  EMPTY_REFUND_DETAILS,
  RefundDetails,
  RefundDetailsForm,
  refundDetailsPayload,
} from './RefundDetailsForm';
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
import { ThemeTokens } from '../theme/themeTokens';
import { AppConfig } from '../types/config';
import {
  fetchReturnInfo,
  ReturnInfo,
  ReturnRequestType,
  submitReturnRequest,
} from '../services/customerService';
import { formatPrice } from '../utils/format';

interface Props {
  visible: boolean;
  orderDetailsId: number | null;
  productName?: string;
  theme: ThemeTokens;
  config?: AppConfig | null;
  onClose: () => void;
  onSubmitted: (type: ReturnRequestType) => void;
}

/** Ask for a return (money back) or an exchange (same product, another size/colour). */
export const ReturnRequestModal: React.FC<Props> = ({
  visible,
  orderDetailsId,
  productName,
  theme,
  config,
  onClose,
  onSubmitted,
}) => {
  const [info, setInfo] = useState<ReturnInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState<ReturnRequestType>('return');
  const [reason, setReason] = useState('');
  const [exchangeNote, setExchangeNote] = useState('');
  const [refund, setRefund] = useState<RefundDetails>(EMPTY_REFUND_DETAILS);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible || !orderDetailsId) return;
    setInfo(null);
    setType('return');
    setReason('');
    setExchangeNote('');
    setRefund(EMPTY_REFUND_DETAILS);
    setError(null);
    setLoading(true);
    fetchReturnInfo(orderDetailsId)
      .then(setInfo)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load details'))
      .finally(() => setLoading(false));
  }, [visible, orderDetailsId]);

  const blockedMessage = !info
    ? null
    : !info.eligible
      ? info.message || 'You can request a return after the item is delivered.'
      : info.alreadyRequested
        ? 'A request for this item has already been sent.'
        : info.expired
          ? 'The return / exchange window for this item has closed.'
          : null;

  const submit = async () => {
    if (!orderDetailsId || !info) return;
    if (!reason.trim()) {
      setError('Please write a reason.');
      return;
    }
    if (type === 'exchange' && !exchangeNote.trim()) {
      setError('Please tell us which size or colour you want.');
      return;
    }
    if (type === 'return') {
      // money back is sent by hand: ask where to send it
      const refundError = checkRefundDetails(refund);
      if (refundError) {
        setError(refundError);
        return;
      }
    }
    setError(null);
    setSubmitting(true);
    try {
      await submitReturnRequest({
        orderDetailsId,
        amount: info.amount,
        reason,
        type,
        exchangeNote,
        refund: type === 'return' ? refundDetailsPayload(refund) : undefined,
      });
      onSubmitted(type);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the request');
    } finally {
      setSubmitting(false);
    }
  };

  const option = (value: ReturnRequestType, title: string, subtitle: string) => {
    const active = type === value;
    return (
      <TouchableOpacity
        key={value}
        onPress={() => setType(value)}
        style={[
          styles.option,
          {
            borderColor: active ? theme.primary : theme.border,
            backgroundColor: active ? theme.primaryLight : theme.surface,
            borderRadius: theme.cardRadius,
          },
        ]}
      >
        <Ionicons
          name={active ? 'radio-button-on' : 'radio-button-off'}
          size={20}
          color={active ? theme.primary : theme.textMuted}
        />
        <View style={{ flex: 1 }}>
          <Text style={[styles.optionTitle, { color: theme.text }]}>{title}</Text>
          <Text style={{ fontSize: 12, color: theme.textMuted }}>{subtitle}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={[styles.sheet, { backgroundColor: theme.background }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>Return / Exchange</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={theme.text} />
            </TouchableOpacity>
          </View>
          {productName ? (
            <Text style={{ color: theme.textMuted, marginBottom: 12 }} numberOfLines={2}>
              {productName}
            </Text>
          ) : null}

          {loading ? (
            <ActivityIndicator style={{ marginVertical: 30 }} color={theme.primary} />
          ) : blockedMessage ? (
            <Text style={{ color: theme.text, marginVertical: 20 }}>{blockedMessage}</Text>
          ) : info ? (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>
              {option(
                'return',
                'Return',
                `Send it back and get ${formatPrice(info.amount, config)} back`
              )}
              {option(
                'exchange',
                'Exchange',
                'Same product in another size or colour. No money is returned.'
              )}

              {type === 'exchange' ? (
                <TextInput
                  value={exchangeNote}
                  onChangeText={setExchangeNote}
                  placeholder="Which size or colour do you want?"
                  placeholderTextColor={theme.textMuted}
                  maxLength={500}
                  style={[
                    styles.input,
                    { borderColor: theme.border, color: theme.text, backgroundColor: theme.surface },
                  ]}
                />
              ) : null}

              {type === 'return' ? (
                <RefundDetailsForm
                  value={refund}
                  onChange={(v) => {
                    setRefund(v);
                    setError(null);
                  }}
                  amountText={formatPrice(info.amount, config)}
                />
              ) : null}

              <TextInput
                value={reason}
                onChangeText={setReason}
                placeholder="Reason (e.g. wrong size, damaged)"
                placeholderTextColor={theme.textMuted}
                multiline
                style={[
                  styles.input,
                  styles.textArea,
                  { borderColor: theme.border, color: theme.text, backgroundColor: theme.surface },
                ]}
              />
            </ScrollView>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {info && !blockedMessage ? (
            <TouchableOpacity
              disabled={submitting}
              onPress={submit}
              style={[
                styles.submit,
                { backgroundColor: theme.primary, borderRadius: theme.cardRadius, opacity: submitting ? 0.7 : 1 },
              ]}
            >
              <Text style={styles.submitText}>
                {submitting
                  ? 'Sending...'
                  : type === 'exchange'
                    ? 'Request Exchange'
                    : 'Request Return'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    padding: 16,
    paddingBottom: 28,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  title: { fontSize: 17, fontWeight: '700' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderWidth: 1,
  },
  optionTitle: { fontSize: 14, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  textArea: { minHeight: 90, textAlignVertical: 'top' },
  error: { color: '#DC2626', marginTop: 10 },
  submit: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
