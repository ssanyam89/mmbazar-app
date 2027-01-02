import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppConfig } from '../context/AppConfigContext';

/**
 * Where to send a refund: a UPI ID or a bank account.
 * Used when cancelling a paid order and when returning an item. MM Bazar sends the money by hand.
 * Field names match the server (App\Services\RefundPayoutService::validateDetails).
 */
export type RefundDetails = {
  refund_method: 'upi' | 'bank';
  upi_id: string;
  account_holder: string;
  account_number: string;
  confirm_account_number: string;
  ifsc: string;
  bank_name: string;
};

export const EMPTY_REFUND_DETAILS: RefundDetails = {
  refund_method: 'upi',
  upi_id: '',
  account_holder: '',
  account_number: '',
  confirm_account_number: '',
  ifsc: '',
  bank_name: '',
};

/** Returns an error message, or '' when the details look fine (the server checks again). */
export function checkRefundDetails(d: RefundDetails): string {
  if (d.refund_method === 'upi') {
    return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/.test(d.upi_id.trim())
      ? ''
      : 'Please enter a valid UPI ID, like name@okaxis.';
  }
  if (!d.account_holder.trim()) return 'Please enter the account holder name.';
  const acc = d.account_number.replace(/\s+/g, '');
  if (!/^[0-9]{9,18}$/.test(acc)) return 'Account number should be 9 to 18 digits.';
  if (acc !== d.confirm_account_number.replace(/\s+/g, '')) return 'The two account numbers do not match.';
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(d.ifsc.trim().toUpperCase())) return 'Please enter a valid IFSC code, like SBIN0001234.';
  if (!d.bank_name.trim()) return 'Please enter the bank name.';
  return '';
}

/** Only the fields for the chosen method, ready to send to the server. */
export function refundDetailsPayload(d: RefundDetails): Record<string, string> {
  if (d.refund_method === 'upi') {
    return { refund_method: 'upi', upi_id: d.upi_id.trim() };
  }
  return {
    refund_method: 'bank',
    account_holder: d.account_holder.trim(),
    account_number: d.account_number.replace(/\s+/g, ''),
    confirm_account_number: d.confirm_account_number.replace(/\s+/g, ''),
    ifsc: d.ifsc.trim().toUpperCase(),
    bank_name: d.bank_name.trim(),
  };
}

export const RefundDetailsForm: React.FC<{
  value: RefundDetails;
  onChange: (value: RefundDetails) => void;
  /** e.g. "₹755.00" */
  amountText?: string;
  error?: string;
}> = ({ value, onChange, amountText, error }) => {
  const { theme } = useAppConfig();
  const set = (patch: Partial<RefundDetails>) => onChange({ ...value, ...patch });

  const methodBtn = (method: RefundDetails['refund_method'], label: string, icon: keyof typeof Ionicons.glyphMap) => {
    const on = value.refund_method === method;
    return (
      <TouchableOpacity
        onPress={() => set({ refund_method: method })}
        activeOpacity={0.85}
        style={[styles.method, { borderColor: on ? theme.primary : theme.border, backgroundColor: on ? theme.primaryLight : theme.surface }]}
      >
        <Ionicons name={icon} size={18} color={on ? theme.primary : theme.textMuted} />
        <Text style={[styles.methodText, { color: on ? theme.primary : theme.text }]}>{label}</Text>
      </TouchableOpacity>
    );
  };

  const field = (
    label: string,
    key: keyof RefundDetails,
    extra: Partial<React.ComponentProps<typeof TextInput>> = {}
  ) => (
    <View style={{ gap: 4 }}>
      <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text>
      <TextInput
        value={value[key]}
        onChangeText={(text) => set({ [key]: text } as Partial<RefundDetails>)}
        placeholderTextColor={theme.textMuted}
        autoCorrect={false}
        style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface }]}
        {...extra}
      />
    </View>
  );

  return (
    <View style={[styles.box, { borderColor: theme.border, backgroundColor: theme.surface }]}>
      <Text style={[styles.title, { color: theme.text }]}>Where should we send your refund?</Text>
      <Text style={[styles.sub, { color: theme.textMuted }]}>
        {amountText ? `Refund amount: ${amountText}. ` : ''}MM Bazar will send the money to this UPI ID or bank account.
      </Text>
      <View style={styles.methods}>
        {methodBtn('upi', 'UPI ID', 'phone-portrait-outline')}
        {methodBtn('bank', 'Bank account', 'business-outline')}
      </View>
      {value.refund_method === 'upi' ? (
        field('UPI ID', 'upi_id', { placeholder: 'name@okaxis', autoCapitalize: 'none', keyboardType: 'email-address' })
      ) : (
        <View style={{ gap: 10 }}>
          {field('Account holder name', 'account_holder', { autoCapitalize: 'words' })}
          {field('Account number', 'account_number', { keyboardType: 'number-pad', maxLength: 18, secureTextEntry: false })}
          {field('Confirm account number', 'confirm_account_number', { keyboardType: 'number-pad', maxLength: 18 })}
          {field('IFSC code', 'ifsc', { placeholder: 'SBIN0001234', autoCapitalize: 'characters', maxLength: 11 })}
          {field('Bank name', 'bank_name', { autoCapitalize: 'words' })}
        </View>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 },
  title: { fontSize: 15, fontWeight: '800' },
  sub: { fontSize: 13, lineHeight: 19 },
  methods: { flexDirection: 'row', gap: 10 },
  method: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  methodText: { fontSize: 14, fontWeight: '700' },
  label: { fontSize: 12, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, height: 46, fontSize: 15 },
  error: { color: '#DC2626', fontSize: 13, fontWeight: '600' },
});
