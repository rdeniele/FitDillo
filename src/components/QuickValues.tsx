import { View, ScrollView } from 'react-native';
import { type ComponentProps } from 'react';
import { AppText, IconButton, PressableScale, TextField } from '@/components/ui';
import { MinusIcon, PlusIcon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { radius, spacing, touchTarget } from '@/design/tokens';
import { hapticTick } from '@/lib/haptics';
import { formatNumber, parseDecimal } from '@/lib/units';

type QuickProps = {
  label: string;
  choices: readonly number[];
  value: number | null;
  format?: (n: number) => string;
  onPick: (n: number) => void;
};

export function QuickValues({ label, choices, value, format = String, onPick }: QuickProps) {
  const { colors } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: spacing.xs }}
      style={{ flexGrow: 0 }}
    >
      {Array.from(new Set(choices)).map((n) => {
        const selected = value === n;
        return (
          <PressableScale
            key={n}
            accessibilityLabel={label + ', ' + format(n)}
            accessibilityState={{ selected }}
            onPress={() => {
              hapticTick();
              onPick(n);
            }}
            style={{
              minWidth: touchTarget,
              minHeight: touchTarget,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: spacing.md,
              borderRadius: radius.md,
              backgroundColor: selected ? colors.accent : colors.surfaceMuted,
            }}
          >
            <AppText tabular variant="labelStrong" tone={selected ? 'onAccent' : 'accent'}>
              {format(n)}
            </AppText>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

type MeasurementProps = ComponentProps<typeof TextField> & {
  value: string;
  onChangeText: (text: string) => void;
  choices: readonly number[];
  step?: number;
  min?: number;
  max?: number;
};

// Leave optional measurements blank until the user picks or enters a value.
export function Measurement({
  choices,
  step = 1,
  min = step,
  max = Infinity,
  ...props
}: MeasurementProps) {
  const current = parseDecimal(props.value);
  const label = props.label + (props.suffix ? ' in ' + props.suffix : '');
  const pick = (n: number) => props.onChangeText(formatNumber(n, 3));
  const bump = (delta: number) => {
    if (current !== null) {
      hapticTick();
      pick(current + delta);
    }
  };
  return (
    <View style={{ gap: spacing.xs }}>
      <TextField {...props} selectTextOnFocus />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        {current !== null && (
          <IconButton
            icon={MinusIcon}
            label={'Decrease ' + label + ' by ' + step}
            disabled={current - step < min}
            onPress={() => bump(-step)}
          />
        )}
        <View style={{ flex: 1 }}>
          <QuickValues choices={choices} label={label} value={current} onPick={pick} />
        </View>
        {current !== null && (
          <IconButton
            icon={PlusIcon}
            label={'Increase ' + label + ' by ' + step}
            disabled={current + step > max}
            onPress={() => bump(step)}
          />
        )}
      </View>
    </View>
  );
}
