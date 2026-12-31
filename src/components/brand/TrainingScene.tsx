import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Animated, Easing, Pressable, View, StyleSheet } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { Dillo } from './Logo';
import { brand } from '@/design/tokens';
import { hapticTick } from '@/lib/haptics';

const HILL_LINES = [0, 1, 2, 3, 4];

/**
 * The single illustrated surface on Today: Dillo running on rolling hills
 * under a mango sun. The ground stays still while Dillo jumps on arrival or tap.
 */
export function TrainingScene() {
  const reduced = useReducedMotion();
  const [phase] = useState(() => new Animated.Value(1));
  const jump = useCallback(() => {
    if (reduced) return;
    phase.setValue(0);
    const movement = Animated.timing(phase, {
      toValue: 1,
      duration: 580,
      easing: Easing.linear,
      useNativeDriver: true,
      isInteraction: false,
    });
    movement.start();
  }, [phase, reduced]);
  useFocusEffect(
    useCallback(() => {
      jump();
      return () => phase.setValue(1);
    }, [phase, jump]),
  );
  const inputRange = [0, 0.16, 0.34, 0.48, 0.62, 0.8, 1];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={StyleSheet.absoluteFill} aria-hidden pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 360 206" preserveAspectRatio="xMaxYMin slice">
          <Rect width={360} height={206} fill={brand.pine} />
          <Circle cx={287} cy={72} r={52} fill={brand.mango} />
          <Path d="M210 61h52l-9 -3h-22z M302 45h52l-17 -4h-21z" fill="#FFE6A5" />
          <Path d="M100 138L219 85L232 87L262 69L289 86L332 56L360 69V206H0Z" fill="#639D78" />
          <Path d="M106 150L225 101L263 70L250 92L285 86L310 101L360 78V206H0Z" fill="#347B60" />
          <Path d="M0 148Q111 149 192 118T360 104V206H0Z" fill="#225B47" />
          <Path d="M0 163Q160 143 233 133T360 129V206H0Z" fill="#12382F" />
          {HILL_LINES.map((line) => (
            <Path
              key={line}
              d={`M175 ${150 + line * 7} Q220 ${129 + line * 6} 298 ${141 + line * 6} T370 ${135 + line * 7}`}
              stroke="#437865"
              fill="none"
            />
          ))}
        </Svg>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="High five Dillo"
        onPress={() => {
          hapticTick();
          jump();
        }}
        style={({ pressed }) => ({
          position: 'absolute',
          right: '3%',
          top: 10,
          width: '40%',
          height: 140,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <Svg width="100%" height="100%" viewBox="-5 -5 170 170">
          <Ellipse cx={80} cy={148} rx={71} ry={8} fill="#09271F" />
        </Svg>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            !reduced && {
              transform: [
                {
                  translateY: phase.interpolate({
                    inputRange,
                    outputRange: [0, 5, -11, -16, -12, 3, 0],
                  }),
                },
                {
                  rotate: phase.interpolate({
                    inputRange,
                    outputRange: ['0deg', '-5deg', '-3deg', '4deg', '6deg', '-2deg', '0deg'],
                  }),
                },
                {
                  scaleY: phase.interpolate({
                    inputRange,
                    outputRange: [1, 0.92, 1.03, 1, 1, 0.94, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width="100%" height="100%" viewBox="-5 -5 170 170">
            <Dillo reverse />
          </Svg>
        </Animated.View>
      </Pressable>
    </View>
  );
}
