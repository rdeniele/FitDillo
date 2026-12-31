import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useStyles, useTheme } from '@/design/theme';
import { radius, spacing, touchTarget, typeScale, type Theme } from '@/design/tokens';

import { AppText } from './AppText';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  /** Shown instead of the helper and announced to screen readers. */
  error?: string;
  helper?: string;
  /** A unit shown inside the field, such as kg or cm. */
  suffix?: string;
}

export function TextField({ label, error, helper, suffix, multiline, ...rest }: TextFieldProps) {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      <AppText variant="label" tone="muted">
        {label}
      </AppText>
      <View
        style={[
          styles.field,
          focused && { borderColor: colors.accent, backgroundColor: colors.surface },
          Boolean(error) && { borderColor: colors.danger },
        ]}
      >
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? helper}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent}
          multiline={multiline}
          {...rest}
          onFocus={(event) => {
            setFocused(true);
            rest.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            rest.onBlur?.(event);
          }}
          style={[styles.input, multiline && styles.multiline]}
        />
        {suffix && (
          <AppText variant="label" tone="muted">
            {suffix}
          </AppText>
        )}
      </View>
      {error ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : helper ? (
        <AppText variant="caption" tone="muted">
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    wrapper: { gap: spacing.xs },
    field: {
      minHeight: touchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surfaceMuted,
    },
    input: {
      flex: 1,
      minHeight: touchTarget - 2,
      paddingVertical: spacing.sm,
      color: colors.text,
      fontFamily: typeScale.body.fontFamily,
      fontSize: typeScale.body.fontSize,
    },
    multiline: { minHeight: 96, textAlignVertical: 'top', paddingTop: spacing.md },
  });
