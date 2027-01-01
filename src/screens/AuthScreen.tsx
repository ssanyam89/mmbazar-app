import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { useToast } from '../context/ToastContext';
import {
  isStrongPassword,
  isValidEmail,
  isValidPhone10,
  PASSWORD_HINT,
  phoneDigits,
  VALIDATION_MESSAGES,
} from '../utils/validation';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import { GoogleAccount, isGoogleSignInAvailable } from '../services/googleAuth';

type Props = NativeStackScreenProps<RootStackParamList, 'Auth'>;

export const AuthScreen: React.FC<Props> = ({ route, navigation }) => {
  const { config, theme } = useAppConfig();
  const { showToast } = useToast();
  const {
    login,
    register,
    sendEmailOtp,
    verifyEmailOtp,
    forgotPassword,
    loginWithGoogle,
    completeGoogleSignup,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'otp' | 'forgot' | 'google'>(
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

  // Email OTP verification
  const [otpEmail, setOtpEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [forgotEmail, setForgotEmail] = useState('');

  // Continue with Google
  const googleOn = isGoogleSignInAvailable(config);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleAccount, setGoogleAccount] = useState<GoogleAccount | null>(null);
  const [googleName, setGoogleName] = useState('');
  const [googlePhone, setGooglePhone] = useState('');

  const handleGoogle = async () => {
    try {
      setGoogleBusy(true);
      const res = await loginWithGoogle();
      if (res.status === 'signed_in') {
        showToast({ type: 'success', message: 'Signed in with Google.' });
        navigation.goBack();
      } else if (res.status === 'needs_phone') {
        setGoogleAccount(res.account);
        setGoogleName(res.account.name);
        setGooglePhone('');
        setMode('google');
      }
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Google sign-in failed' });
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleGoogleSignup = async () => {
    if (!googleAccount) return;
    if (!googleName.trim()) {
      showToast({ type: 'error', message: 'Please enter your name.' });
      return;
    }
    if (!isValidPhone10(googlePhone)) {
      showToast({ type: 'error', message: VALIDATION_MESSAGES.phone });
      return;
    }
    try {
      setSubmitting(true);
      await completeGoogleSignup(googleAccount, googleName, `+91${phoneDigits(googlePhone)}`);
      showToast({ type: 'success', message: 'Welcome to MM Bazar!' });
      navigation.goBack();
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not create account' });
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const maskEmail = (value: string) => {
    const [name, domain] = value.split('@');
    if (!domain) return value;
    const visible = name.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(name.length - 2, 1))}@${domain}`;
  };

  /** Sends the OTP and switches to the OTP step. */
  const startEmailOtp = async (targetEmail?: string) => {
    if (!targetEmail) {
      showToast({ type: 'info', message: 'Please sign in with your email address to verify your account.' });
      return;
    }
    const active = await sendEmailOtp(targetEmail);
    if (!active) {
      showToast({ type: 'error', message: 'Email verification is not enabled right now. Please contact support.' });
      return;
    }
    setOtpEmail(targetEmail);
    setOtp('');
    setResendIn(60);
    setMode('otp');
  };

  const handleVerifyOtp = async () => {
    if (!/^\d{4,6}$/.test(otp.trim())) {
      showToast({ type: 'error', message: 'Please enter the 6-digit code from your email.' });
      return;
    }
    try {
      setSubmitting(true);
      await verifyEmailOtp(otpEmail, otp);
      navigation.goBack();
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'OTP is not matched' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendIn > 0) return;
    try {
      setSubmitting(true);
      await sendEmailOtp(otpEmail);
      setResendIn(60);
      showToast({ type: 'success', message: `A new code was sent to ${maskEmail(otpEmail)}.` });
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Please try again later.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async () => {
    const value = forgotEmail.trim();
    if (!isValidEmail(value)) {
      showToast({ type: 'error', message: VALIDATION_MESSAGES.email });
      return;
    }
    try {
      setSubmitting(true);
      const message = await forgotPassword(value);
      showToast({ type: 'info', message: message });
      setMode('login');
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not send reset link' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (mode === 'login') {
      if (!emailOrPhone.trim() || password.length < 6) {
        showToast({ type: 'error', message: 'Please enter email/phone and password (min 6 characters).' });
        return;
      }
      try {
        setSubmitting(true);
        const res = await login(emailOrPhone, password);
        if (res.needsVerification) {
          await startEmailOtp(res.email);
        } else {
          navigation.goBack();
        }
      } catch (err) {
        showToast({ type: 'error', message: err instanceof Error ? err.message : 'Invalid credentials' });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!fName.trim() || !lName.trim() || !email.trim() || !phone.trim() || !password) {
      showToast({ type: 'error', message: 'Please fill all fields.' });
      return;
    }
    if (!isValidEmail(email)) {
      showToast({ type: 'error', message: VALIDATION_MESSAGES.email });
      return;
    }
    if (!isValidPhone10(phone)) {
      showToast({ type: 'error', message: VALIDATION_MESSAGES.phone });
      return;
    }
    if (!isStrongPassword(password)) {
      showToast({ type: 'error', message: VALIDATION_MESSAGES.password });
      return;
    }

    try {
      setSubmitting(true);
      const res = await register({
        f_name: fName.trim(),
        l_name: lName.trim(),
        email: email.trim(),
        // same format the website saves (+91 and 10 digits)
        phone: `+91${phoneDigits(phone)}`,
        password,
      });
      if (res.needsVerification) {
        await startEmailOtp(res.email);
      } else {
        navigation.goBack();
      }
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not create account' });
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
          {mode === 'login'
            ? 'Sign In'
            : mode === 'register'
              ? 'Create Account'
              : mode === 'otp'
                ? 'Verify Email'
                : mode === 'google'
                  ? 'Almost done'
                  : 'Forgot Password'}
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
            {mode === 'otp' ? (
              <>
                <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                  Enter the 6-digit code sent to{'\n'}
                  <Text style={{ color: theme.text, fontWeight: '700' }}>
                    {maskEmail(otpEmail)}
                  </Text>
                </Text>
                <TextInput
                  value={otp}
                  onChangeText={(v) => setOtp(v.replace(/[^0-9]/g, '').slice(0, 6))}
                  placeholder="------"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="number-pad"
                  autoFocus
                  maxLength={6}
                  textContentType="oneTimeCode"
                  autoComplete="one-time-code"
                  style={[
                    styles.input,
                    styles.otpInput,
                    { color: theme.text, borderColor: theme.border },
                  ]}
                />
                <TouchableOpacity
                  disabled={submitting}
                  onPress={handleVerifyOtp}
                  style={[
                    styles.submitBtn,
                    { backgroundColor: theme.primary, borderRadius: theme.cardRadius },
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitText}>Verify & Continue</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={resendIn > 0 || submitting}
                  onPress={handleResendOtp}
                  style={styles.switchBtn}
                >
                  <Text style={[styles.switchText, { color: theme.textMuted }]}>
                    Didn't get the code?{' '}
                    <Text
                      style={{
                        color: resendIn > 0 ? theme.textMuted : theme.primary,
                        fontWeight: '700',
                      }}
                    >
                      {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend OTP'}
                    </Text>
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setMode('login')} style={styles.switchBtn}>
                  <Text style={[styles.switchText, { color: theme.primary }]}>
                    Back to Sign In
                  </Text>
                </TouchableOpacity>
              </>
            ) : mode === 'google' && googleAccount ? (
              <>
                <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                  Signing up as{'\n'}
                  <Text style={{ color: theme.text, fontWeight: '700' }}>{googleAccount.email}</Text>
                  {'\n'}Add your mobile number for order updates and delivery.
                </Text>
                <TextInput
                  value={googleName}
                  onChangeText={setGoogleName}
                  placeholder="Full Name"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.input, { color: theme.text, borderColor: theme.border }]}
                />
                <TextInput
                  value={googlePhone}
                  onChangeText={(t) => setGooglePhone(phoneDigits(t))}
                  placeholder="10 digit mobile number"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="number-pad"
                  maxLength={10}
                  autoFocus
                  style={[styles.input, { color: theme.text, borderColor: theme.border }]}
                />
                <TouchableOpacity
                  disabled={submitting}
                  onPress={handleGoogleSignup}
                  style={[styles.submitBtn, { backgroundColor: theme.primary, borderRadius: theme.cardRadius }]}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitText}>Create Account</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setMode('login')} style={styles.switchBtn}>
                  <Text style={[styles.switchText, { color: theme.primary }]}>Back to Sign In</Text>
                </TouchableOpacity>
              </>
            ) : mode === 'forgot' ? (
              <>
                <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                  Enter your registered email. We'll send you a link to reset
                  your password.
                </Text>
                <TextInput
                  value={forgotEmail}
                  onChangeText={setForgotEmail}
                  placeholder="Email Address"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    { color: theme.text, borderColor: theme.border },
                  ]}
                />
                <TouchableOpacity
                  disabled={submitting}
                  onPress={handleForgot}
                  style={[
                    styles.submitBtn,
                    { backgroundColor: theme.primary, borderRadius: theme.cardRadius },
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitText}>Send Reset Link</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setMode('login')} style={styles.switchBtn}>
                  <Text style={[styles.switchText, { color: theme.primary }]}>
                    Back to Sign In
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
            <>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              {mode === 'login'
                ? 'Welcome back! Sign in to continue shopping.'
                : 'Register your customer account.'}
            </Text>

            {googleOn ? (
              <>
                <TouchableOpacity
                  onPress={handleGoogle}
                  disabled={googleBusy || submitting}
                  activeOpacity={0.85}
                  style={[styles.googleBtn, { borderColor: theme.border, backgroundColor: theme.surface }]}
                >
                  {googleBusy ? (
                    <ActivityIndicator color={theme.primary} />
                  ) : (
                    <>
                      <Image source={require('../../assets/google-g.png')} style={styles.googleIcon} resizeMode="contain" />
                      <Text style={[styles.googleText, { color: theme.text }]}>
                        {mode === 'login' ? 'Continue with Google' : 'Sign up with Google'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
                <View style={styles.orRow}>
                  <View style={[styles.orLine, { backgroundColor: theme.border }]} />
                  <Text style={[styles.orText, { color: theme.textMuted }]}>or</Text>
                  <View style={[styles.orLine, { backgroundColor: theme.border }]} />
                </View>
              </>
            ) : null}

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
                  onChangeText={(t) => setPhone(phoneDigits(t))}
                  placeholder="10 digit mobile number"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="number-pad"
                  maxLength={10}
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
            {mode === 'register' ? (
              <Text
                style={{
                  fontSize: 12,
                  marginTop: -4,
                  color: password && !isStrongPassword(password) ? '#DC2626' : password ? '#15803D' : theme.textMuted,
                }}
              >
                {password && isStrongPassword(password) ? 'Strong password ✓' : PASSWORD_HINT}
              </Text>
            ) : null}

            {mode === 'login' && (
              <TouchableOpacity
                onPress={() => {
                  setForgotEmail(emailOrPhone.includes('@') ? emailOrPhone.trim() : '');
                  setMode('forgot');
                }}
                style={styles.forgotBtn}
              >
                <Text style={[styles.switchText, { color: theme.primary }]}>
                  Forgot password?
                </Text>
              </TouchableOpacity>
            )}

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
            </>
            )}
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
  forgotBtn: {
    alignSelf: 'flex-end',
    marginTop: -4,
  },
  googleBtn: {
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleText: { fontSize: 15, fontWeight: '700' },
  googleIcon: { width: 20, height: 20 },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 2 },
  orLine: { flex: 1, height: 1 },
  orText: { fontSize: 12, fontWeight: '600' },
  otpInput: {
    textAlign: 'center',
    fontSize: 22,
    letterSpacing: 10,
    fontWeight: '700',
  },
});
