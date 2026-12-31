import { FlatList, StyleSheet, View } from 'react-native';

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
      <View
        accessible={false}
        style={[
          styles.indicator,
          { borderColor: selected ? colors.onAccent : colors.borderStrong },
        ]}
      >
        {selected ? <CheckIcon size={16} weight="bold" color={colors.onAccent} /> : null}
      </View>
      <AppText
        style={{ flexShrink: 1 }}
        variant="labelStrong"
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
  scrollable?: boolean;
}

export function ChipGroup<T extends string>({
  options,
  selected,
  onToggle,
  scrollable,
  label,
}: ChipGroupProps<T>) {
  if (scrollable)
    return (
      <FlatList
        horizontal
        accessibilityLabel={label}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={5}
        windowSize={3}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.xs }}
        data={options}
        extraData={selected}
        keyExtractor={(o) => o.value}
        renderItem={({ item }) => (
          <Chip
            label={item.label}
            selected={selected.includes(item.value)}
            onPress={() => onToggle(item.value)}
          />
        )}
      />
    );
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
    indicator: {
      width: 20,
      height: 20,
      borderRadius: radius.full,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chip: {
      maxWidth: '100%',
      paddingVertical: spacing.sm,
      minHeight: touchTarget,
      paddingHorizontal: spacing.md,
      borderRadius: radius.lg,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.surfaceMuted,
    },
    selected: { backgroundColor: colors.accent },
  });
