import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { AppText, Button, ChipGroup, PressableScale, SectionHeader } from '@/components/ui';
import { useTheme } from '@/design/theme';
import { useSettingsStore } from '@/features/settings/settingsStore';

const figures = [
  ['Slim', 12, 9, 12, 3, 5],
  ['Medium', 15, 13, 15, 4, 6],
  ['Full hips', 14, 12, 20, 4, 8],
  ['Full torso', 18, 19, 18, 5, 7],
  ['Athletic', 17, 11, 14, 5, 6],
  ['Muscular', 19, 13, 16, 6, 7],
] as const;
const groups = [
  [
    'Goal',
    'Cut',
    'Bulk',
    'Recomposition',
    'Maintenance',
    'Strength',
    'Endurance',
    'General fitness',
    'Athletic performance',
  ],
  [
    'Preferred build',
    'V-taper',
    'Athletic',
    'Lean muscular',
    'Large muscular',
    'Balanced',
    'Strength-focused',
    'Personal',
  ],
  [
    'Discipline',
    'Bodybuilding',
    'Powerlifting',
    'Olympic weightlifting',
    'Calisthenics',
    'Functional fitness',
    'Sports conditioning',
    'General strength',
    'Endurance training',
  ],
] as const;

export function Preferences() {
  const { colors } = useTheme();
  const settings = useSettingsStore((s) => s.settings);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  async function toggle(field: string, value: string) {
    const key = 'insights.' + field;
    try {
      setError(false);
      await useSettingsStore.getState().set(key, settings[key] === value ? '' : value);
    } catch {
      setError(true);
    }
  }
  return (
    <>
      <Button
        label={open ? 'Hide preferences' : 'Optional build and goals'}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          <SectionHeader title="Current build" />
          <AppText tone="muted">
            Pick the closest illustration if you like. These preferences are for your own reference.
            Only the muscle choices above change suggestions. Tap again to clear a choice.
          </AppText>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {figures.map(([name, s, w, h, a, l]) => {
              const active = settings['insights.build'] === name;
              const fill = active ? colors.accent : colors.textMuted;
              return (
                <PressableScale
                  key={name}
                  style={{
                    alignItems: 'center',
                    width: 96,
                    padding: 4,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: fill,
                    backgroundColor: active ? colors.surfaceMuted : colors.background,
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={name + ' build'}
                  accessibilityState={{ selected: active }}
                  onPress={() => toggle('build', name)}
                >
                  <Svg width={72} height={126} viewBox="-36 0 72 126">
                    <Circle cx={0} cy={11} r={8} fill={fill} />
                    {[-1, 1].map((side) => (
                      <G key={side} transform={'scale(' + side + ' 1)'}>
                        <Path
                          fill={fill}
                          d={`M-0.3 17 H4 L5 21 Q${s} 23 ${s} 28 C${s} 39 ${w - 1} 42 ${w} 51 L${h} 62 L${h - 1} 73 Q${l * 2} 84 ${l * 2 - 2} 91 Q${l * 2} 100 ${l + 3} 116 L${l + 7} 121 Q${l + 8} 124 ${l - 2} 123 L${l - 3} 91 L1 71 L-0.3 71Z`}
                        />
                        <Path
                          fill={fill}
                          d={`M${s - 4} 24 Q${s + a * 2} 23 ${s + a * 2} 45 Q${s + a * 2 + 4} 58 ${s + a * 2 + 3} 69 Q${s + a * 2} 74 ${s + a * 2 - 2} 68 L${s + 2} 45 Z`}
                        />
                      </G>
                    ))}
                  </Svg>
                  <AppText variant="caption">
                    {active ? '✓ ' : ''}
                    {name}
                  </AppText>
                </PressableScale>
              );
            })}
          </View>
          {groups.map(([field, ...values]) => (
            <View key={field} style={{ gap: 8 }}>
              <SectionHeader title={field} />
              <ChipGroup<string>
                label={field}
                options={values.map((value) => ({ label: value, value }))}
                selected={[settings['insights.' + field] ?? '']}
                onToggle={(value) => toggle(field, value)}
              />
            </View>
          ))}
          {error && <AppText>Could not save your preference.</AppText>}
        </>
      )}
    </>
  );
}
