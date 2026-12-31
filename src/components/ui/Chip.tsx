import { StyleSheet, View } from 'react-native';

import { useStyles, useTheme } from '@/design/theme';
import { radius, spacing, touchTarget, type Theme } from '@/design/tokens';

import { AppText } from './AppText';
import { CheckIcon } from './icons';
import { PressableScale } from './PressableScale';

export interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}

/** A selectable option. Selection is shown by fill and a check, never by color alone. */
export function Chip({ label, selected, onPress, testID }: ChipProps) {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      testID={testID}
      style={[styles.chip, selected && styles.selected]}
    >
      {selected && <CheckIcon size={16} weight="bold" color={colors.onAccent} />}
      <AppText
        variant={selected ? 'labelStrong' : 'label'}
        tone={selected ? 'onAccent' : 'default'}
      >
        {label}
      </AppText>
    </PressableScale>
  );
}

export interface ChipGroupProps<T extends string> {
  options: readonly { value: T; label: string }[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  /** Names the group for screen readers. */
  label: string;
}

export function ChipGroup<T extends string>({
  options,
  selected,
  onToggle,
  label,
}: ChipGroupProps<T>) {
  return (
    <View style={groupStyles.group} accessibilityLabel={label}>
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          selected={selected.includes(option.value)}
          onPress={() => onToggle(option.value)}
        />
      ))}
    </View>
  );
}

const groupStyles = StyleSheet.create({
  group: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    chip: {
      minHeight: touchTarget,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: colors.surfaceMuted,
    },
    selected: { backgroundColor: colors.accent },
  });
