import { useState } from 'react';
import { View } from 'react-native';
import { AppText, Chip, IconButton, PressableScale } from '@/components/ui';
import { MinusIcon, PlusIcon } from '@/components/ui/icons';
import { Reveal } from '@/components/ui/Feedback';
import { useTheme } from '@/design/theme';
import { radius, touchTarget } from '@/design/tokens';
import { clockText, minutes } from '@/features/nutrition/timing';
import { hapticTick } from '@/lib/haptics';

export function ClockPicker({
  label,
  value,
  change,
}: {
  label: string;
  value: string;
  change: (clock: string) => void;
}) {
  const { colors } = useTheme();
  const [part, setPart] = useState<'hour' | 'minute'>();
  const time = minutes(value) ?? 0;
  const hour = Math.floor(time / 60);
  const minute = time % 60;
  function update(n: number) {
    hapticTick();
    change(clockText(n));
  }
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <AppText variant="label" style={{ flexGrow: 1 }}>
          {label}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {(['hour', 'minute'] as const).map((unit, i) => (
            <View key={unit} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {i === 1 && <AppText>:</AppText>}
              <PressableScale
                accessibilityLabel={label + ' ' + unit + ', ' + value.split(':')[i]}
                accessibilityState={{ expanded: part === unit }}
                onPress={() => setPart(part === unit ? undefined : unit)}
                style={{
                  borderRadius: radius.md,
                  minHeight: touchTarget,
                  minWidth: touchTarget,
                  padding: 8,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: part === unit ? colors.accent : colors.surfaceMuted,
                }}
              >
                <AppText variant="bodyStrong" tabular tone={part === unit ? 'onAccent' : 'default'}>
                  {value.split(':')[i]}
                </AppText>
              </PressableScale>
            </View>
          ))}
        </View>
      </View>
      {part && (
        <Reveal>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {Array.from({ length: part === 'hour' ? 24 : 12 }, (_, i) => {
              const n = part === 'hour' ? i : i * 5;
              return (
                <Chip
                  key={n}
                  label={String(n).padStart(2, '0')}
                  selected={(part === 'hour' ? hour : minute) === n}
                  onPress={() => {
                    update(part === 'hour' ? n * 60 + minute : hour * 60 + n);
                    setPart(part === 'hour' ? 'minute' : undefined);
                  }}
                />
              );
            })}
          </View>
          {part === 'minute' && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <IconButton
                icon={MinusIcon}
                label={label + ' minus one minute'}
                onPress={() => update(time - 1)}
              />
              <AppText variant="caption" tone="muted">
                Fine-tune minutes
              </AppText>
              <IconButton
                icon={PlusIcon}
                label={label + ' plus one minute'}
                onPress={() => update(time + 1)}
              />
            </View>
          )}
        </Reveal>
      )}
    </View>
  );
}
