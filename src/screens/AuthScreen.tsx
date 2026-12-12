import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Auth'>;

export const AuthScreen: React.FC<Props> = ({ route, navigation }) => {
  const { config, theme } = useAppConfig();
  const { login, register } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>(
    route.params?.initialMode || 'login'
  );
  const [submitting, setSubmitting] = useState(false);

  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [fName, setFName] = useState('');
  const [lName, setLName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async () => {
    if (mode === 'login') {
      if (!emailOrPhone.trim() || password.length < 6) {
        Alert.alert(
          'Invalid Input',
          'Please enter email/phone and password (min 6 characters).'
        );
        return;
      }
      try {
        setSubmitting(true);
        const res = await login(emailOrPhone, password);
        if (res.needsVerification) {
          Alert.alert('Verification Required', res.message || '');
        } else {
          navigation.goBack();
        }
      } catch (err) {
        Alert.alert(
          'Login Failed',
          err instanceof Error ? err.message : 'Invalid credentials'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (
      !fName.trim() ||
      !lName.trim() ||
      !email.trim() ||
      !phone.trim() ||
      password.length < 6
    ) {
      Alert.alert(
        'Invalid Input',
        'Please fill all fields and use a password of at least 6 characters.'
      );
      return;
    }

    try {
      setSubmitting(true);
      const res = await register({
        f_name: fName.trim(),
        l_name: lName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
      if (res.needsVerification) {
        Alert.alert('Account Created', res.message || '');
        setMode('login');
      } else {
        navigation.goBack();
      }
    } catch (err) {
      Alert.alert(
        'Registration Failed',
        err instanceof Error ? err.message : 'Could not create account'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.background }]}
      edges={['top', 'bottom']}
    >
      <View
        style={[
          styles.topBar,
          { backgroundColor: theme.surface, borderBottomColor: theme.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <Ionicons name="close" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.topTitle, { color: theme.text }]}>
          {mode === 'login' ? 'Sign In' : 'Create Account'}
        </Text>
        <View style={styles.backBtn} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderRadius: theme.cardRadius,
              },
            ]}
          >
            <Text style={[styles.brandTitle, { color: theme.primary }]}>
              {config?.company_name || 'MM Bazar'}
            </Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              {mode === 'login'
                ? 'Welcome back! Sign in to continue shopping.'
                : 'Register your customer account.'}
            </Text>

            {mode === 'login' ? (
              <TextInput
                value={emailOrPhone}
                onChangeText={setEmailOrPhone}
                placeholder="Email or Phone"
                placeholderTextColor={theme.textMuted}
                autoCapitalize="none"
                style={[
                  styles.input,
                  { color: theme.text, borderColor: theme.border },
                ]}
              />
            ) : (
              <>
                <View style={styles.row}>
                  <TextInput
                    value={fName}
                    onChangeText={setFName}
                    placeholder="First Name"
                    placeholderTextColor={theme.textMuted}
                    style={[
                      styles.input,
                      styles.half,
                      { color: theme.text, borderColor: theme.border },
                    ]}
                  />
                  <TextInput
                    value={lName}
                    onChangeText={setLName}
                    placeholder="Last Name"
                    placeholderTextColor={theme.textMuted}
                    style={[
                      styles.input,
                      styles.half,
                      { color: theme.text, borderColor: theme.border },
                    ]}
                  />
                </View>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Email Address"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    { color: theme.text, borderColor: theme.border },
                  ]}
                />
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Phone Number (with country code)"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="phone-pad"
                  style={[
                    styles.input,
                    { color: theme.text, borderColor: theme.border },
                  ]}
                />
              </>
            )}

            <View style={[styles.passwordWrap, { borderColor: theme.border }]}>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Password"
                placeholderTextColor={theme.textMuted}
                secureTextEntry={!showPassword}
                style={[styles.passwordInput, { color: theme.text }]}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={theme.textMuted}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              disabled={submitting}
              onPress={handleSubmit}
              style={[
                styles.submitBtn,
                {
                  backgroundColor: theme.primary,
                  borderRadius: theme.cardRadius,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitText}>
                  {mode === 'login' ? 'Sign In' : 'Sign Up'}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() =>
                setMode((m) => (m === 'login' ? 'register' : 'login'))
              }
              style={styles.switchBtn}
            >
              <Text style={[styles.switchText, { color: theme.textMuted }]}>
                {mode === 'login'
                  ? "Don't have an account? "
                  : 'Already have an account? '}
                <Text style={{ color: theme.primary, fontWeight: '700' }}>
                  {mode === 'login' ? 'Sign Up' : 'Sign In'}
                </Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  scroll: {
    padding: 16,
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    padding: 20,
    borderWidth: 1,
    gap: 12,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  half: {
    flex: 1,
  },
  input: {
    height: 46,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  passwordWrap: {
    height: 46,
    borderWidth: 1,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
  },
  passwordInput: {
    flex: 1,
    fontSize: 14,
  },
  eyeBtn: {
    paddingHorizontal: 12,
    height: '100%',
    justifyContent: 'center',
  },
  submitBtn: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  switchBtn: {
    marginTop: 8,
    alignItems: 'center',
  },
  switchText: {
    fontSize: 13,
  },
});
