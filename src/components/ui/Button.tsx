import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { useStyles, useTheme } from '@/design/theme';
import { depth, motion, radius, spacing, touchTarget, type Theme } from '@/design/tokens';
import { HoldFill } from './Feedback';

import { AppText, type TextTone } from './AppText';
import { PressableScale } from './PressableScale';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  /** Optional shortcut. Short taps retain the accessible primary action. */
  onHold?: () => void;
  variant?: ButtonVariant;
  /** Rendered before the label. Size it at 20. */
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  /** Narrower padding for buttons placed in a row or beside other content. */
  compact?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

const labelTone: Record<ButtonVariant, TextTone> = {
  primary: 'onHighlight',
  secondary: 'accent',
  ghost: 'accent',
  danger: 'danger',
};

/**
 * One primary (mango) button per screen at most: it marks the main action.
 * Everything else is secondary or ghost.
 */
export function Button({
  label,
  onPress,
  onHold,
  variant = 'secondary',
  icon,
  disabled,
  loading,
  compact,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
}: ButtonProps) {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();
  const [holding, setHolding] = useState(false);

  return (
    <PressableScale
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      delayLongPress={motion.holdMs}
      onPressIn={onHold ? () => setHolding(true) : undefined}
      onPressOut={onHold ? () => setHolding(false) : undefined}
      onLongPress={onHold}
      testID={testID}
      style={[
        styles.base,
        styles[variant],
        onHold && { overflow: 'hidden' },
        compact && styles.compact,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.onHighlight : colors.accent} />
      ) : (
        <>
          {onHold && <HoldFill pressed={holding && !disabled} />}
          {icon}
          <AppText
            variant="bodyStrong"
            tone={labelTone[variant]}
            style={{ flexShrink: 1 }}
            align="center"
          >
            {label}
          </AppText>
        </>
      )}
    </PressableScale>
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    base: {
      flexShrink: 1,
      minHeight: touchTarget,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderRadius: radius.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    // Hugs its content when its parent does not stretch it (a row, or alignItems set).
    compact: { paddingHorizontal: spacing.md },
    primary: {
      ...depth.raised,
      backgroundColor: colors.highlight,
      borderTopColor: 'rgba(255,255,255,0.55)',
      borderBottomColor: 'rgba(16,61,50,0.20)',
    },
    secondary: { backgroundColor: colors.surface, borderColor: colors.borderStrong },
    ghost: { backgroundColor: 'transparent' },
    danger: { backgroundColor: 'transparent' },
  });
