import { useState } from 'react';
import { View } from 'react-native';
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated';
import Svg, { Path, Circle } from 'react-native-svg';
import { AppText, PressableScale, Button } from '@/components/ui';
import { CheckIcon, TargetIcon, type Icon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { hapticTick } from '@/lib/haptics';
import { Reveal } from '@/components/ui/Feedback';
import { builds } from './model';

const pop = ZoomIn.springify().damping(16).stiffness(240);
function Figure({ index, color }: { index: number; color: string }) {
  const [shoulder, waist, hip] = ([
    [12, 8, 11],
    [11, 7, 10],
    [15, 11, 14],
    [13, 12, 13],
    [18, 10, 13],
    [20, 12, 15],
    [17, 16, 18],
    [19, 19, 20],
  ][index] ?? [14, 11, 13]) as [number, number, number];
  return (
    <Svg width={54} height={78} viewBox="-30 0 60 90" accessible={false}>
      <Circle cx={0} cy={9} r={7} fill={color} />
      <Path
        fill={color}
        d={`M-4 15 L4 15 L${shoulder} 19 Q${shoulder + 4} 21 ${shoulder + 5} 29 L${hip + 8} 51 Q${hip + 6} 55 ${hip + 3} 52 L${shoulder - 1} 29 Q${waist - 1} 37 ${hip} 50 L${hip - 4} 85 L5 85 L0 54 L-5 85 L${4 - hip} 85 L${-hip} 50 Q${1 - waist} 37 ${1 - shoulder} 29 L${-hip - 3} 52 Q${-hip - 6} 55 ${-hip - 8} 51 L${-shoulder - 5} 29 Q${-shoulder - 4} 21 ${-shoulder} 19 Z`}
      />
    </Svg>
  );
}
export function Choices<T extends string>({
  items,
  value,
  pick,
  figures = false,
  icon: IconView = TargetIcon,
}: {
  items: readonly T[];
  value?: T;
  pick: (next: T | undefined) => void;
  figures?: boolean;
  icon?: Icon;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {items.map((item) => {
        const active = value === item;
        const color = active ? colors.onAccent : colors.accent;
        return (
          <PressableScale
            key={item}
            accessibilityLabel={item}
            accessibilityState={{ selected: active }}
            onPress={() => {
              hapticTick();
              pick(active ? undefined : item);
            }}
            style={{
              flexGrow: 1,
              flexBasis: '45%',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: active ? colors.accent : colors.surfaceMuted,
              borderRadius: 16,
              padding: 12,
              gap: 8,
            }}
          >
            {figures ? (
              <Figure index={builds.findIndex((b) => String(b) === item)} color={color} />
            ) : active ? (
              <Animated.View entering={reduced ? undefined : pop}>
                <CheckIcon size={24} weight="bold" color={color} />
              </Animated.View>
            ) : (
              <IconView size={24} color={color} />
            )}
            <AppText align="center" variant="labelStrong" tone={active ? 'onAccent' : 'default'}>
              {active && figures ? '✓ ' : ''}
              {item}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}
export function Tip({ text }: { text: string }) {
  const [open, toggle] = useState(false);
  return (
    <>
      <Button
        compact
        variant="ghost"
        label={open ? 'Hide explanation' : 'Why we ask'}
        onPress={() => toggle(!open)}
      />
      {open && (
        <Reveal>
          <AppText tone="muted">{text}</AppText>
        </Reveal>
      )}
    </>
  );
}
