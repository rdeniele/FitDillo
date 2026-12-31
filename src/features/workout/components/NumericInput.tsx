import { useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { useStyles, useTheme } from '@/design/theme';
import { radius, touchTarget, typeScale, type Theme } from '@/design/tokens';

export interface NumericInputProps {
  /** The stored value in canonical units, or null when empty. */
  value: number | null;
  onChange: (value: number | null) => void;
  /** Turns typed text into a stored value. Returns null when the text is not usable yet. */
  parse: (text: string) => number | null;
  /** Turns a stored value back into text for display. */
  format: (value: number) => string;
  accessibilityLabel: string;
  placeholder?: string;
  keyboardType?: TextInputProps['keyboardType'];
  invalid?: boolean;
  testID?: string;
}

/**
 * A compact number field for set rows. It keeps what was typed (so "82." can become
 * "82.5") and only reports values that parse; clearing the field reports null.
 */
export function NumericInput({
  value,
  onChange,
  parse,
  format,
  accessibilityLabel,
  placeholder,
  keyboardType = 'decimal-pad',
  invalid,
  testID,
}: NumericInputProps) {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();
  const [text, setText] = useState(() => (value === null ? '' : format(value)));
  const [reported, setReported] = useState(value);

  // The value changed from outside (filled in from last time, or cleared by a swap):
  // show it, unless it is simply what the current text already means.
  if (value !== reported) {
    setReported(value);
    if (parse(text) !== value) setText(value === null ? '' : format(value));
  }

  return (
    <TextInput
      accessibilityLabel={accessibilityLabel}
      value={text}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      selectionColor={colors.accent}
      keyboardType={keyboardType}
      selectTextOnFocus
      maxLength={8}
      testID={testID}
      onChangeText={(next) => {
        setText(next);
        const parsed = next.trim() === '' ? null : parse(next);
        if (next.trim() !== '' && parsed === null) return;
        setReported(parsed);
        onChange(parsed);
      }}
      style={[styles.input, invalid && { borderColor: colors.danger }]}
    />
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    input: {
      flex: 1,
      minWidth: 56,
      height: touchTarget,
      paddingHorizontal: 4,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surface,
      color: colors.text,
      textAlign: 'center',
      fontFamily: typeScale.bodyStrong.fontFamily,
      fontSize: typeScale.bodyStrong.fontSize,
      fontVariant: ['tabular-nums'],
    },
  });
