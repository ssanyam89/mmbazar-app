import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  GestureResponderEvent,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';

/**
 * Small, light animations used across the app.
 * Only React Native's own Animated (native driver), so no new native code and it works over OTA.
 */

/** Length of the small animations across the app (0.5 s). */
export const ANIM_MS = 500;
/** Press feedback: 0.25 s in + 0.25 s back out = 0.5 s. */
const PRESS_MS = ANIM_MS / 2;

const OUTER_KEYS = new Set([
  'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf',
  'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical',
  'marginStart', 'marginEnd', 'position', 'top', 'bottom', 'left', 'right', 'zIndex',
]);

/** A button that shrinks a little while pressed and springs back. */
export const PressableScale: React.FC<
  Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scaleTo?: number; children?: React.ReactNode }
> = ({ style, scaleTo = 0.94, onPressIn, onPressOut, children, ...rest }) => {
  const scale = useRef(new Animated.Value(1)).current;
  // layout styles (flex, margins, position) belong on the outer touch area, the rest on the part that scales
  const flat = (StyleSheet.flatten(style) || {}) as ViewStyle & Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  Object.keys(flat).forEach((key) => {
    (OUTER_KEYS.has(key) ? outer : inner)[key] = flat[key];
  });
  const to = (value: number) =>
    Animated.timing(scale, {
      toValue: value,
      duration: PRESS_MS,
      // pressing in is smooth, letting go springs back a little past 1
      easing: value === 1 ? Easing.out(Easing.back(2)) : Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();

  return (
    <Pressable
      {...rest}
      style={outer as ViewStyle}
      onPressIn={(e: GestureResponderEvent) => {
        to(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        to(1);
        onPressOut?.(e);
      }}
    >
      <Animated.View style={[inner as ViewStyle, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
};

/**
 * Returns an Animated value that "pops" (grows a bit and settles) every time `trigger` changes.
 * Skips the first render, so nothing jumps when a screen opens.
 */
export function usePop(trigger: unknown, amount = 1.18): Animated.Value {
  const scale = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scale.setValue(1);
    Animated.sequence([
      Animated.timing(scale, { toValue: amount, duration: ANIM_MS * 0.4, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: ANIM_MS * 0.6, easing: Easing.out(Easing.back(2.5)), useNativeDriver: true }),
    ]).start();
  }, [trigger, amount, scale]);
  return scale;
}

/** Fades in and slides up a few pixels when it first appears. */
export const FadeInView: React.FC<{
  delay?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}> = ({ delay = 0, distance = 12, style, children }) => {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: ANIM_MS,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [delay, progress]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};

/** Springs in from a slightly smaller size when it first appears (e.g. the − qty + stepper). */
export const PopInView: React.FC<{ style?: StyleProp<ViewStyle>; children?: React.ReactNode }> = ({
  style,
  children,
}) => {
  const scale = useRef(new Animated.Value(0.75)).current;
  useEffect(() => {
    Animated.timing(scale, { toValue: 1, duration: ANIM_MS, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start();
  }, [scale]);
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
};
