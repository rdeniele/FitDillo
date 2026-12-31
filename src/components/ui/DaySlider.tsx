import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme } from '@/design/theme';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

export function DaySlider({ value, change }: { value: number; change: (days: number) => void }) {
  const { colors } = useTheme();
  const [width, resize] = useState(0);
  const active = useSharedValue(value);
  useEffect(() => active.set(value), [value, active]);
  const stride = Math.max(1, width / 8);
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: (active.get() + 0.5) * stride - 16 }],
  }));
  const pan = usePanGesture({
    activeOffsetX: [-8, 8],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      active.set(Math.max(0, Math.min(7, Math.floor(e.x / stride))));
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.canceled) active.set(value);
      else if (active.get() !== value) scheduleOnRN(change, active.get());
    },
  });
  return (
    <GestureDetector gesture={pan}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Days per week"
        accessibilityValue={{ min: 0, max: 7, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) =>
          change(
            Math.max(0, Math.min(7, value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))),
          )
        }
        onLayout={(e) => resize(e.nativeEvent.layout.width)}
        style={{
          minHeight: 56,
          flexDirection: 'row',
          alignItems: 'center',
          borderRadius: 16,
          backgroundColor: colors.surfaceMuted,
        }}
      >
        {width > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: colors.highlight,
              },
              thumb,
            ]}
          />
        )}
        {Array.from({ length: 8 }, (_, i) => (
          <PressableScale
            key={i}
            accessibilityLabel={i + ' days'}
            accessibilityState={{ selected: i === value }}
            style={{ flex: 1, minHeight: 56, justifyContent: 'center' }}
            onPress={() => change(i)}
          >
            <AppText
              align="center"
              variant="labelStrong"
              tone="default"
              style={{
                backgroundColor: colors.surfaceMuted,
                borderRadius: 12,
                alignSelf: 'center',
                minWidth: 24,
              }}
            >
              {i}
            </AppText>
          </PressableScale>
        ))}
      </View>
    </GestureDetector>
  );
}
