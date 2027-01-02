import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, Easing, Modal, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale } from './anim';

const BG = '#1b0a46';
const YELLOW = '#FFD600';
const GREEN = '#22C55E';
const CONFETTI_COLORS = [YELLOW, GREEN, '#F97316', '#EC4899', '#38BDF8', '#FFFFFF'];
const PIECES = 38;
const AUTO_CLOSE_MS = 4000;

type Piece = {
  x: number;
  drift: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
  spin: number;
  round: boolean;
};

/**
 * "Order placed!" celebration: confetti, a green tick that pops in, and a short message.
 * Closes by itself after a few seconds, or when the customer taps the button.
 */
export const OrderSuccessOverlay: React.FC<{
  visible: boolean;
  message?: string;
  onDone: () => void;
}> = ({ visible, message, onDone }) => {
  const { width, height } = Dimensions.get('window');

  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: PIECES }, (_, i) => ({
        x: Math.random() * width,
        drift: (Math.random() - 0.5) * 120,
        size: 6 + Math.random() * 7,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        delay: Math.random() * 450,
        duration: 1900 + Math.random() * 1200,
        spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
        round: i % 3 === 0,
      })),
    // new confetti each time it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible, width]
  );

  const backdrop = useRef(new Animated.Value(0)).current;
  const circle = useRef(new Animated.Value(0)).current;
  const tick = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const text = useRef(new Animated.Value(0)).current;
  const fall = useRef(pieces.map(() => new Animated.Value(0))).current;
  const done = useRef(false);

  // keep one Animated value per confetti piece
  while (fall.length < pieces.length) fall.push(new Animated.Value(0));

  useEffect(() => {
    if (!visible) return;
    done.current = false;
    [backdrop, circle, tick, ring, text, ...fall].forEach((v) => v.setValue(0));

    Animated.parallel([
      // the whole entrance (tick, ring and text) takes 1 second
      Animated.timing(backdrop, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(150),
        Animated.timing(circle, { toValue: 1, duration: 500, easing: Easing.out(Easing.back(1.8)), useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.delay(450),
        Animated.timing(tick, { toValue: 1, duration: 400, easing: Easing.out(Easing.back(2.2)), useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.delay(400),
        Animated.timing(ring, { toValue: 1, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.delay(600),
        Animated.timing(text, { toValue: 1, duration: 400, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      ...pieces.map((p, i) =>
        Animated.sequence([
          Animated.delay(p.delay),
          Animated.timing(fall[i], { toValue: 1, duration: p.duration, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ])
      ),
    ]).start();

    const timer = setTimeout(close, AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  function close() {
    if (done.current) return;
    done.current = true;
    Animated.timing(backdrop, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => onDone());
  }

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={close}>
      <Animated.View style={[styles.root, { opacity: backdrop }]}>
        {pieces.map((p, i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: -20,
              left: p.x,
              width: p.size,
              height: p.round ? p.size : p.size * 1.8,
              borderRadius: p.round ? p.size / 2 : 2,
              backgroundColor: p.color,
              transform: [
                { translateY: fall[i].interpolate({ inputRange: [0, 1], outputRange: [0, height + 40] }) },
                { translateX: fall[i].interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
                {
                  rotate: fall[i].interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }),
                },
              ],
            }}
          />
        ))}

        <View style={styles.center}>
          <View style={styles.badgeWrap}>
            <Animated.View
              style={[
                styles.ring,
                {
                  opacity: ring.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.55, 0] }),
                  transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.9] }) }],
                },
              ]}
            />
            <Animated.View style={[styles.circle, { transform: [{ scale: circle }] }]}>
              <Animated.View
                style={{
                  opacity: tick,
                  transform: [{ scale: tick.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
                }}
              >
                <Ionicons name="checkmark" size={68} color="#FFFFFF" />
              </Animated.View>
            </Animated.View>
          </View>

          <Animated.View
            style={{
              alignItems: 'center',
              opacity: text,
              transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
            }}
          >
            <Text style={styles.title}>Order placed!</Text>
            <Text style={styles.sub}>{message || 'Thank you for shopping with MM Bazar.\nWe are packing your order.'}</Text>
            <PressableScale onPress={close} style={styles.btn} accessibilityRole="button">
              <Text style={styles.btnText}>View my orders</Text>
            </PressableScale>
          </Animated.View>
        </View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  badgeWrap: { width: 170, height: 170, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  ring: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: GREEN,
  },
  circle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: GREEN,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  title: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', marginBottom: 8 },
  sub: { color: 'rgba(255,255,255,0.82)', fontSize: 15, textAlign: 'center', lineHeight: 22, marginBottom: 26 },
  btn: { backgroundColor: YELLOW, paddingHorizontal: 30, paddingVertical: 14, borderRadius: 999 },
  btnText: { color: BG, fontWeight: '800', fontSize: 16 },
});
