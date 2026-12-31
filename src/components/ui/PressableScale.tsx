import { useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { motion } from '@/design/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/**
 * Press feedback shared by every tappable control: the control dips on press-in and the
 * action commits on release. A two-state change, so it is a CSS transition rather than a
 * worklet. With reduced motion on, only the opacity changes.
 */
export function PressableScale({
  style,
  disabled,
  children,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const [pressed, setPressed] = useState(false);
  const reduceMotion = useReducedMotion();
  const active = pressed && !disabled;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      pressRetentionOffset={16}
      {...rest}
      disabled={disabled}
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={[
        style,
        {
          opacity: disabled ? 0.45 : active ? 0.8 : 1,
          transform: [{ scale: active && !reduceMotion ? motion.pressScale : 1 }],
          transitionProperty:
            rest.accessibilityState?.selected === undefined
              ? ['opacity', 'transform']
              : ['opacity', 'transform', 'backgroundColor'],
          transitionDuration: reduceMotion ? 0 : motion.pressDurationMs,
          transitionTimingFunction: 'ease-out',
        },
      ]}
    >
      {children}
    </AnimatedPressable>
  );
}
