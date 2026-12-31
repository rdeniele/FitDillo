import type { ReactNode } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { useStyles } from '@/design/theme';
import { maxContentWidth, radius, spacing, touchTarget, type Theme } from '@/design/tokens';

import { AppText } from './AppText';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { MinusIcon, PlusIcon } from './icons';
import { PressableScale } from './PressableScale';

/** Section title with an optional action aligned to the right. */
export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={sectionStyles.row}>
      <AppText variant="heading" accessibilityRole="header" style={sectionStyles.title}>
        {title}
      </AppText>
      {action}
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 32 },
  title: { flex: 1 },
});

export interface SegmentedControlProps<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

/** A small set of mutually exclusive choices shown side by side. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
}: SegmentedControlProps<T>) {
  const styles = useStyles(createStyles);
  return (
    <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <PressableScale
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected, checked: selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.segmentSelected]}
          >
            <AppText
              align="center"
              variant={selected ? 'labelStrong' : 'label'}
              tone={selected ? 'onAccent' : 'default'}
            >
              {option.label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}

export interface StepperProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (value: number) => string;
}

/** Minus and plus around a value, for small counts where typing is slower. */
export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  step = 1,
  format = String,
}: StepperProps) {
  const styles = useStyles(createStyles);
  return (
    <View style={styles.stepper}>
      <AppText variant="label" tone="muted" style={styles.stepperLabel}>
        {label}
      </AppText>
      <IconButton
        icon={MinusIcon}
        label={`Decrease ${label}`}
        disabled={value - step < min}
        onPress={() => onChange(value - step)}
      />
      <AppText
        variant="bodyStrong"
        tabular
        align="center"
        style={styles.stepperValue}
        accessibilityLabel={`${label}: ${format(value)}`}
      >
        {format(value)}
      </AppText>
      <IconButton
        icon={PlusIcon}
        label={`Increase ${label}`}
        disabled={value + step > max}
        onPress={() => onChange(value + step)}
      />
    </View>
  );
}

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before anything that cannot be undone. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const styles = useStyles(createStyles);
  const reduced = useReducedMotion();
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={onCancel}
    >
      <Pressable style={styles.scrim} onPress={onCancel} accessibilityLabel={cancelLabel}>
        {/* Presses inside the dialog must not reach the scrim and dismiss it. */}
        <Pressable style={styles.dialog} accessibilityRole="alert" onPress={() => undefined}>
          <AppText variant="heading">{title}</AppText>
          {message ? <AppText tone="muted">{message}</AppText> : null}
          <View style={styles.dialogActions}>
            <Button label={cancelLabel} variant="ghost" onPress={onCancel} compact />
            <Button
              label={confirmLabel}
              variant={destructive ? 'danger' : 'secondary'}
              onPress={onConfirm}
              compact
              testID="confirm"
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    segments: {
      flexDirection: 'row',
      padding: spacing.xs,
      gap: spacing.xs,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceMuted,
    },
    segment: {
      flex: 1,
      minHeight: touchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
    },
    segmentSelected: { backgroundColor: colors.accent },
    stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    stepperLabel: { flex: 1 },
    stepperValue: { minWidth: 56 },
    scrim: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xxl,
      backgroundColor: colors.scrim,
    },
    dialog: {
      width: '100%',
      maxWidth: maxContentWidth - 160,
      padding: spacing.xl,
      gap: spacing.md,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
    },
    dialogActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
  });
