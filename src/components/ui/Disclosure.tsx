import { useCallback, useState, type ReactNode } from 'react';
import { useFocusEffect } from 'expo-router';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  useReducedMotion,
  FadeOut,
  ZoomIn,
  LinearTransition,
} from 'react-native-reanimated';
import { useTheme } from '@/design/theme';
import { depth, motion, radius, spacing } from '@/design/tokens';
import { hapticTick } from '@/lib/haptics';
import { PressableScale } from './PressableScale';
import { AppText } from './AppText';

export function Disclosure({
  label,
  children,
  menu = false,
  floating = false,
}: {
  label: string;
  children: ReactNode | ((close: () => void) => ReactNode);
  menu?: boolean;
  floating?: boolean;
}) {
  const [open, set] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (!open || !floating) return;
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        set(false);
        return true;
      });
      return () => {
        back.remove();
        set(false);
      };
    }, [open, floating]),
  );
  const reduced = useReducedMotion();
  const { colors } = useTheme();
  const body = typeof children === 'function' ? () => children(() => set(false)) : () => children;
  return (
    <>
      {floating && open && (
        <Pressable
          style={[StyleSheet.absoluteFill, { zIndex: 1, backgroundColor: colors.scrim }]}
          accessible={false}
          testID="quick-actions-backdrop"
          onPress={() => set(false)}
        />
      )}
      <Animated.View
        accessibilityViewIsModal={floating && open}
        onAccessibilityEscape={() => set(false)}
        pointerEvents={floating ? 'box-none' : 'auto'}
        layout={reduced || floating ? undefined : LinearTransition.duration(motion.enterMs)}
        style={[
          floating
            ? {
                position: 'absolute',
                zIndex: 2,
                bottom: spacing.lg,
                right: spacing.lg,
                left: spacing.lg,
                maxHeight: '90%',
                flexDirection: 'column-reverse',
                alignItems: 'flex-end',
              }
            : { borderRadius: radius.xl, backgroundColor: colors.glass, ...depth.raised },
        ]}
      >
        <PressableScale
          accessibilityLabel={floating && open ? 'Close quick actions' : label}
          accessibilityState={{ expanded: open }}
          onPress={() => {
            hapticTick();
            set(!open);
          }}
          style={{
            minHeight: 56,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingHorizontal: floating ? 0 : spacing.lg,
            ...(floating
              ? {
                  width: 56,
                  borderRadius: 28,
                  justifyContent: 'center',
                  backgroundColor: colors.accent,
                  ...depth.raised,
                }
              : {}),
          }}
        >
          {!floating && (
            <AppText variant="bodyStrong" style={{ flex: 1 }}>
              {label}
            </AppText>
          )}
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: floating ? 'transparent' : colors.surfaceMuted,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {(menu ? [-1, 0, 1] : [-1, 1]).map((i) => (
              <Animated.View
                key={i}
                style={{
                  position: 'absolute',
                  width: floating ? 20 : 16,
                  height: 2,
                  borderRadius: 1,
                  backgroundColor: floating ? colors.onAccent : colors.accent,
                  opacity: i === 0 && open ? 0 : 1,
                  transform: [
                    { translateY: !open && menu ? i * 5 : 0 },
                    { rotate: open ? i * 45 + 'deg' : menu || i === 1 ? '0deg' : '90deg' },
                  ],
                  transitionProperty: ['transform', 'opacity'],
                  transitionDuration: reduced ? 0 : motion.pressDurationMs,
                }}
              />
            ))}
          </View>
        </PressableScale>
        {open && (
          <Animated.View
            entering={reduced ? undefined : ZoomIn.duration(motion.enterMs)}
            exiting={reduced ? undefined : FadeOut.duration(motion.pressDurationMs)}
            style={
              floating
                ? {
                    width: 280,
                    maxWidth: '100%',
                    flexShrink: 1,
                    marginBottom: spacing.md,
                    backgroundColor: colors.surface,
                    borderRadius: radius.xl,
                    transformOrigin: 'right bottom',
                    ...depth.floating,
                  }
                : {
                    paddingHorizontal: spacing.md,
                    paddingBottom: spacing.md,
                    gap: spacing.md,
                    flexShrink: 1,
                    transformOrigin: 'right top',
                  }
            }
          >
            {floating ? (
              <ScrollView
                style={{ flexGrow: 0, borderRadius: radius.xl }}
                bounces={false}
                contentContainerStyle={{ padding: spacing.sm, gap: spacing.xs }}
              >
                {body()}
              </ScrollView>
            ) : (
              body()
            )}
          </Animated.View>
        )}
      </Animated.View>
    </>
  );
}
