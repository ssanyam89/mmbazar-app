import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

/**
 * Brand intro shown between the native splash and the home screen.
 * Same purple background and logo as the native splash, so the hand-over is seamless:
 * the logo pops up, a delivery scooter rides along the road, and the screen fades into the app.
 */

export const INTRO_BG = '#1b0a46';
const ACCENT = '#FFD600';
const MIN_SHOW_MS = 1700;

type Props = {
  /** true once the app has what it needs (store settings loaded, update check done) */
  ready: boolean;
  /** optional line under the tagline, e.g. "Updating app…" */
  status?: string | null;
  /** called right after the native splash should be hidden (first frame drawn) */
  onFirstFrame?: () => void;
  /** called when the fade-out has finished */
  onFinish: () => void;
};

export const IntroSplash: React.FC<Props> = ({ ready, status, onFirstFrame, onFinish }) => {
  const { width } = useWindowDimensions();
  const roadWidth = Math.min(width - 80, 300);

  const logoScale = useRef(new Animated.Value(0.82)).current;
  const logoLift = useRef(new Animated.Value(0)).current;
  const textIn = useRef(new Animated.Value(0)).current;
  const roadIn = useRef(new Animated.Value(0)).current;
  const ride = useRef(new Animated.Value(0)).current;
  const dash = useRef(new Animated.Value(0)).current;
  const fadeOut = useRef(new Animated.Value(1)).current;

  const startedAt = useRef(Date.now());
  const [minTimeDone, setMinTimeDone] = useState(false);
  const leaving = useRef(false);

  useEffect(() => {
    // logo pops and lifts, then the words and the road come in
    Animated.sequence([
      Animated.spring(logoScale, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(logoLift, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(textIn, { toValue: 1, duration: 480, delay: 120, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(roadIn, { toValue: 1, duration: 420, delay: 200, useNativeDriver: true }),
      ]),
    ]).start();

    const rideLoop = Animated.loop(
      Animated.timing(ride, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.quad), useNativeDriver: true })
    );
    const dashLoop = Animated.loop(
      Animated.timing(dash, { toValue: 1, duration: 450, easing: Easing.linear, useNativeDriver: true })
    );
    rideLoop.start();
    dashLoop.start();

    const timer = setTimeout(() => setMinTimeDone(true), MIN_SHOW_MS);
    return () => {
      clearTimeout(timer);
      rideLoop.stop();
      dashLoop.stop();
    };
  }, [logoScale, logoLift, textIn, roadIn, ride, dash]);

  useEffect(() => {
    if (!ready || !minTimeDone || leaving.current) return;
    leaving.current = true;
    Animated.timing(fadeOut, { toValue: 0, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(
      () => onFinish()
    );
  }, [ready, minTimeDone, fadeOut, onFinish]);

  const scooterX = ride.interpolate({ inputRange: [0, 1], outputRange: [-40, roadWidth + 10] });
  const dashX = dash.interpolate({ inputRange: [0, 1], outputRange: [0, -28] });

  return (
    <Animated.View
      pointerEvents={ready && minTimeDone ? 'none' : 'auto'}
      style={[
        StyleSheet.absoluteFill,
        styles.wrap,
        {
          opacity: fadeOut,
          transform: [{ scale: fadeOut.interpolate({ inputRange: [0, 1], outputRange: [1.06, 1] }) }],
        },
      ]}
      onLayout={() => onFirstFrame?.()}
    >
      <Animated.View
        style={{
          transform: [
            { translateY: logoLift.interpolate({ inputRange: [0, 1], outputRange: [0, -36] }) },
            { scale: logoScale },
          ],
        }}
      >
        <Image source={require('../../assets/icon.png')} style={styles.logo} />
      </Animated.View>

      <Animated.View
        style={{
          alignItems: 'center',
          opacity: textIn,
          transform: [{ translateY: textIn.interpolate({ inputRange: [0, 1], outputRange: [16, -12] }) }],
        }}
      >
        <Text style={styles.title}>Fast delivery</Text>
        <Text style={styles.tagline}>Groceries & daily essentials at your door</Text>
      </Animated.View>

      <Animated.View style={[styles.roadBox, { width: roadWidth, opacity: roadIn }]}>
        <Animated.View style={[styles.scooter, { transform: [{ translateX: scooterX }] }]}>
          <View style={styles.speedLines}>
            <View style={[styles.speedLine, { width: 14 }]} />
            <View style={[styles.speedLine, { width: 9 }]} />
          </View>
          <MaterialCommunityIcons name="moped" size={34} color={ACCENT} />
        </Animated.View>
        <View style={styles.road}>
          <Animated.View style={[styles.dashRow, { transform: [{ translateX: dashX }] }]}>
            {Array.from({ length: Math.ceil(roadWidth / 28) + 2 }).map((_, i) => (
              <View key={i} style={styles.dash} />
            ))}
          </Animated.View>
        </View>
      </Animated.View>

      <View style={styles.footer}>
        <Text style={styles.status}>{status || ' '}</Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: { backgroundColor: INTRO_BG, alignItems: 'center', justifyContent: 'center', zIndex: 100, elevation: 100 },
  logo: { width: 132, height: 132, borderRadius: 30 },
  title: { color: '#FFFFFF', fontSize: 26, fontWeight: '900', letterSpacing: 0.3, marginTop: 4 },
  tagline: { color: ACCENT, fontSize: 14, fontWeight: '700', marginTop: 4 },
  roadBox: { height: 58, marginTop: 18, justifyContent: 'flex-end', overflow: 'hidden' },
  scooter: { position: 'absolute', bottom: 10, left: 0, flexDirection: 'row', alignItems: 'center' },
  speedLines: { marginRight: 2, gap: 4, alignItems: 'flex-end' },
  speedLine: { height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.55)' },
  road: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden', justifyContent: 'center' },
  dashRow: { flexDirection: 'row' },
  dash: { width: 16, height: 2, marginRight: 12, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.7)' },
  footer: { position: 'absolute', bottom: 56, left: 0, right: 0, alignItems: 'center' },
  status: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600' },
});
