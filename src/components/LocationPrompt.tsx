import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppConfig } from '../context/AppConfigContext';
import {
  markLocationPromptSeen,
  requestLocationPermission,
  shouldShowLocationPrompt,
  warmUpLocation,
} from '../utils/location';

/**
 * Shown once, right after the first launch: explains why MM Bazar needs the location, then opens
 * the system "Allow location" dialog. With the permission given, the address form picks up the
 * exact location by itself, so the delivery charge is worked out from the right distance.
 */
export const LocationPrompt: React.FC<{ ready: boolean }> = ({ ready }) => {
  const { theme } = useAppConfig();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [asking, setAsking] = useState(false);
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    shouldShowLocationPrompt().then((show) => {
      if (alive && show) setVisible(true);
    });
    return () => {
      alive = false;
    };
  }, [ready]);

  useEffect(() => {
    if (!visible) return;
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [visible, pulse]);

  const close = async () => {
    await markLocationPromptSeen();
    setVisible(false);
  };

  const allow = async () => {
    setAsking(true);
    const res = await requestLocationPermission();
    setAsking(false);
    if (res.granted) {
      warmUpLocation();
      await close();
      return;
    }
    if (!res.canAskAgain) {
      setBlocked(true);
      return;
    }
    await close();
  };

  if (!visible) return null;

  const ring = (delay: number) => ({
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45 - delay * 0.15, 0] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1 + delay * 0.2, 2.1 + delay * 0.2] }) }],
  });

  return (
    <Modal visible animationType="slide" transparent={false} statusBarTranslucent onRequestClose={close}>
      <View style={[styles.wrap, { backgroundColor: theme.background, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.art}>
          <Animated.View style={[styles.ring, { borderColor: theme.primary }, ring(0)]} />
          <Animated.View style={[styles.ring, { borderColor: theme.primary }, ring(1)]} />
          <View style={[styles.pin, { backgroundColor: theme.primary }]}>
            <Ionicons name="location" size={46} color="#FFFFFF" />
          </View>
        </View>

        <Text style={[styles.title, { color: theme.text }]}>Allow location for exact delivery</Text>
        <Text style={[styles.body, { color: theme.textMuted }]}>
          MM Bazar uses your location to find your nearest store, show the right delivery charge and help our
          delivery partner reach your door.
        </Text>

        <View style={styles.points}>
          {[
            ['flash-outline', 'Faster delivery from the nearest store'],
            ['pricetag-outline', 'Correct delivery charge, no surprises'],
            ['shield-checkmark-outline', 'Used only while you use the app'],
          ].map(([icon, text]) => (
            <View key={text} style={styles.point}>
              <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={18} color={theme.primary} />
              <Text style={[styles.pointText, { color: theme.text }]}>{text}</Text>
            </View>
          ))}
        </View>

        <View style={{ flex: 1 }} />

        {blocked ? (
          <>
            <Text style={[styles.blocked, { color: theme.textMuted }]}>
              Location is turned off for MM Bazar. Open Settings → Permissions → Location and choose
              "Allow only while using the app".
            </Text>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
              onPress={() => {
                Linking.openSettings().catch(() => undefined);
                close();
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryText}>Open Settings</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: theme.primary, opacity: asking ? 0.7 : 1 }]}
            onPress={allow}
            disabled={asking}
            activeOpacity={0.85}
          >
            <Ionicons name="navigate" size={18} color="#FFFFFF" />
            <Text style={styles.primaryText}>Allow location</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={close} style={styles.laterBtn}>
          <Text style={[styles.laterText, { color: theme.textMuted }]}>Not now</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 24, alignItems: 'center' },
  art: { width: 180, height: 180, alignItems: 'center', justifyContent: 'center', marginTop: 24, marginBottom: 20 },
  ring: { position: 'absolute', width: 96, height: 96, borderRadius: 48, borderWidth: 3 },
  pin: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  title: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  body: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 10 },
  points: { alignSelf: 'stretch', marginTop: 22, gap: 12, paddingHorizontal: 8 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pointText: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  blocked: { fontSize: 13, textAlign: 'center', marginBottom: 12, lineHeight: 18 },
  primaryBtn: {
    alignSelf: 'stretch',
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  laterBtn: { paddingVertical: 14, paddingHorizontal: 24 },
  laterText: { fontSize: 14, fontWeight: '600' },
});
