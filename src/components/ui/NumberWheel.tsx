import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '@/design/theme';
import { radius } from '@/design/tokens';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

const cell = 64;
// Snap on the platform scroller. Only commit settled changes to the form.
export function NumberWheel({
  values,
  value,
  onChange,
  label,
}: {
  values: readonly number[];
  value: number;
  onChange: (v: number) => void;
  label: string;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [width, resize] = useState(0);
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const index = Math.max(0, values.indexOf(value));
  const last = values.length - 1;
  const position = (i: number) => ref.current?.scrollTo({ x: i * cell, animated: !reduced });
  useEffect(() => {
    if (width) ref.current?.scrollTo({ x: index * cell, animated: false });
  }, [width, index]);
  function commit(i: number) {
    const next = values[Math.max(0, Math.min(last, i))];
    if (next !== undefined && next !== value) onChange(next);
  }
  return (
    <View
      onLayout={(e) => resize(e.nativeEvent.layout.width)}
      style={{
        minHeight: 56,
        borderRadius: radius.lg,
        overflow: 'hidden',
        backgroundColor: colors.surfaceMuted,
      }}
    >
      {width > 0 && (
        <>
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 4,
              bottom: 4,
              left: (width - cell) / 2,
              width: cell,
              borderRadius: radius.md,
              backgroundColor: colors.surface,
            }}
          />
          <ScrollView
            ref={ref}
            horizontal
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={label}
            accessibilityValue={{ min: values[0], max: values[last], now: value }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) =>
              commit(index + (e.nativeEvent.actionName === 'increment' ? 1 : -1))
            }
            showsHorizontalScrollIndicator={false}
            snapToInterval={cell}
            decelerationRate="fast"
            bounces={false}
            contentContainerStyle={{ paddingHorizontal: Math.max(0, (width - cell) / 2) }}
            onScrollEndDrag={(e) => {
              if (e.nativeEvent.velocity?.x === 0)
                commit(Math.round(e.nativeEvent.contentOffset.x / cell));
            }}
            onMomentumScrollEnd={(e) => commit(Math.round(e.nativeEvent.contentOffset.x / cell))}
          >
            {values.map((n, i) => (
              <PressableScale
                key={n}
                accessibilityLabel={n + ' ' + label}
                accessibilityState={{ selected: n === value }}
                style={{
                  minHeight: 56,
                  width: cell,
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
                onPress={() => {
                  position(i);
                  commit(i);
                }}
              >
                <AppText
                  variant={n === value ? 'heading' : 'label'}
                  tone={n === value ? 'accent' : 'muted'}
                  tabular
                >
                  {n}
                </AppText>
              </PressableScale>
            ))}
          </ScrollView>
        </>
      )}
    </View>
  );
}
