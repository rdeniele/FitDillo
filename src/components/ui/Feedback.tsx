import { type ReactNode } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '@/design/theme';
import { motion } from '@/design/tokens';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';
import { CheckIcon } from './icons';

export function Reveal({
  children,
  kind = 'enter',
  enabled = true,
  delay = 0,
}: {
  children: ReactNode;
  enabled?: boolean;
  delay?: number;
  kind?: 'enter' | 'success' | 'sheet' | 'error';
}) {
  const reduced = useReducedMotion();
  if (!enabled || reduced) return <>{children}</>;
  const distance = kind === 'sheet' ? 16 : kind === 'error' ? -4 : 8;
  return (
    <Animated.View
      style={{
        flexShrink: kind === 'sheet' ? 1 : 0,
        animationName: {
          from: {
            opacity: 0,
            transform: [{ translateY: distance }, { scale: kind === 'success' ? 0.96 : 1 }],
          },
          to: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
        },
        animationDelay: delay,
        animationFillMode: 'backwards',
        animationDuration:
          kind === 'sheet'
            ? motion.sheetMs
            : kind === 'success'
              ? motion.successMs
              : motion.enterMs,
        animationTimingFunction: 'ease-out',
      }}
    >
      {children}
    </Animated.View>
  );
}

export function Meter({
  fraction,
  label,
  duration = motion.progressMs,
}: {
  fraction: number;
  label: string;
  duration?: number;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const value = Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0;
  return (
    <View
      style={[styles.track, { backgroundColor: colors.surfaceMuted }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
    >
      <Animated.View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          bottom: 0,
          right: 0,
          backgroundColor: colors.accent,
          transformOrigin: 'left center',
          transform: [{ scaleX: value }],
          transitionProperty: 'transform',
          transitionDuration: reduced ? 0 : duration,
          transitionTimingFunction: 'linear',
        }}
      />
    </View>
  );
}

export function SuccessNote({ label, undo }: { label: string; undo?: () => void }) {
  const { colors } = useTheme();
  return (
    <Reveal kind="success">
      <View
        style={styles.note}
        accessible={!undo}
        accessibilityLiveRegion="polite"
        accessibilityLabel={label}
      >
        <CheckIcon size={20} color={colors.accent} weight="bold" />
        <AppText style={{ flexShrink: 1 }} variant="bodyStrong" tone="accent">
          {label}
        </AppText>
        {undo && (
          <PressableScale
            accessibilityLabel="Undo last action"
            onPress={undo}
            style={{ marginLeft: 'auto', minHeight: 48, minWidth: 48, justifyContent: 'center' }}
          >
            <AppText variant="labelStrong" tone="accent">
              Undo
            </AppText>
          </PressableScale>
        )}
      </View>
    </Reveal>
  );
}

export function HoldFill({ pressed }: { pressed: boolean }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 4,
        backgroundColor: colors.onHighlight,
        opacity: reduced ? (pressed ? 0.5 : 0) : 0.75,
        transformOrigin: 'left center',
        transform: [{ scaleX: reduced || pressed ? 1 : 0 }],
        transitionProperty: 'transform',
        transitionDuration: reduced ? 0 : pressed ? motion.holdMs : motion.pressDurationMs,
        transitionTimingFunction: 'linear',
      }}
    />
  );
}
const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  note: { flexDirection: 'row', gap: 8, alignItems: 'center' },
});
