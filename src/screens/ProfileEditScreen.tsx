import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import { updateProfile } from '../services/customerService';

type Props = NativeStackScreenProps<RootStackParamList, 'ProfileEdit'>;

export const ProfileEditScreen: React.FC<Props> = ({ navigation }) => {
  const { theme } = useAppConfig();
  const { showToast } = useToast();
  const { user, refreshUser } = useAuth();

  const [fName, setFName] = useState(user?.f_name || '');
  const [lName, setLName] = useState(user?.l_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!fName.trim() || !lName.trim() || !phone.trim()) {
      showToast({ type: 'error', message: 'First name, last name and phone are required.' });
      return;
    }
    if (password && password.length < 6) {
      showToast({ type: 'error', message: 'Password must be at least 6 characters.' });
      return;
    }

    try {
      setSaving(true);
      await updateProfile({
        f_name: fName.trim(),
        l_name: lName.trim(),
        phone: phone.trim(),
        ...(password ? { password } : {}),
      });
      await refreshUser();
      showToast({ type: 'success', message: 'Profile updated' });
      navigation.goBack();
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not update profile' });
    } finally {
      setSaving(false);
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
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.topTitle, { color: theme.text }]}>
          Edit Profile
        </Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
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
          <Text style={[styles.label, { color: theme.textMuted }]}>
            First Name
          </Text>
          <TextInput
            value={fName}
            onChangeText={setFName}
            style={[
              styles.input,
              { color: theme.text, borderColor: theme.border },
            ]}
          />

          <Text style={[styles.label, { color: theme.textMuted }]}>
            Last Name
          </Text>
          <TextInput
            value={lName}
            onChangeText={setLName}
            style={[
              styles.input,
              { color: theme.text, borderColor: theme.border },
            ]}
          />

          <Text style={[styles.label, { color: theme.textMuted }]}>
            Phone Number
          </Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            style={[
              styles.input,
              { color: theme.text, borderColor: theme.border },
            ]}
          />

          <Text style={[styles.label, { color: theme.textMuted }]}>
            New Password (Optional)
          </Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Leave blank to keep current password"
            placeholderTextColor={theme.textMuted}
            secureTextEntry
            style={[
              styles.input,
              { color: theme.text, borderColor: theme.border },
            ]}
          />

          <TouchableOpacity
            disabled={saving}
            onPress={handleSave}
            style={[
              styles.saveBtn,
              {
                backgroundColor: theme.primary,
                borderRadius: theme.cardRadius,
              },
            ]}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveText}>Save Changes</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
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
  },
  card: {
    padding: 16,
    borderWidth: 1,
    gap: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  saveBtn: {
    marginTop: 10,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
