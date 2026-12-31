import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { brand, fonts } from '@/design/tokens';
import { LogoMark } from './Logo';
import artwork from './artwork.json';

interface Props {
  ready: boolean;
  fontsReady: boolean;
  onComplete: () => void;
  onLayout?: () => void;
}

/** Runs alongside local startup. A slow migration leaves the illustration in place. */
export function Launch({ ready, fontsReady, onComplete, onLayout }: Props) {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const size = Math.min(width / 390, height / 660, 1.25);
  const scene = Math.min(width / 390, height / 560);
  const [rise] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [fade] = useState(() => new Animated.Value(1));
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (reduced) return;
    const entrance = Animated.timing(rise, {
      toValue: 1,
      duration: 680,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    entrance.start(({ finished }) => {
      if (finished) setEntered(true);
    });
    return () => entrance.stop();
  }, [reduced, rise]);
  useEffect(() => {
    if (!ready) return;
    if (reduced) {
      onComplete();
      return;
    }
    if (!entered) return;
    const exit = Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver: true });
    exit.start(({ finished }) => {
      if (finished) onComplete();
    });
    return () => exit.stop();
  }, [entered, fade, onComplete, ready, reduced]);
  const shift = (start: number, end: number) =>
    reduced ? end : rise.interpolate({ inputRange: [0, 1], outputRange: [start, end] });
  return (
    <Animated.View
      style={[styles.launch, { opacity: fade }]}
      onLayout={onLayout}
      accessible
      accessibilityLabel="Opening NourishBase"
      accessibilityRole="progressbar"
      testID="launch-screen"
    >
      <Animated.View style={{ transform: [{ translateY: shift(0, -50 * size) }] }}>
        <LogoMark size={103 * size} color={brand.mango} />
      </Animated.View>
      {fontsReady && (
        <Animated.Text
          allowFontScaling={false}
          style={{
            position: 'absolute',
            top: '50%',
            marginTop: 10 * size,
            fontFamily: fonts.display,
            fontSize: 35 * size,
            lineHeight: 44 * size,
            letterSpacing: -1.225 * size,
            color: '#F7F8F4',
            opacity: shift(0, 1),
            transform: [{ translateY: shift(10, 0) }],
          }}
        >
          NourishBase
        </Animated.Text>
      )}
      <View style={{ position: 'absolute', width, bottom: 0, height: 200 * scene }}>
        <Animated.View
          style={{
            position: 'absolute',
            left: (width * 269) / 390 - 33 * scene,
            top: 12 * scene,
            width: 66 * scene,
            height: 66 * scene,
            borderRadius: 100,
            backgroundColor: brand.mango,
            transform: [{ translateY: shift(60 * scene, 0) }],
          }}
        />
        <Svg width="100%" height="100%" viewBox="0 0 390 200" preserveAspectRatio="none">
          {artwork.hills.map(([fill, d]) => (
            <Path key={fill} fill={fill} d={d} />
          ))}
        </Svg>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  launch: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.pine,
    overflow: 'hidden',
  },
});
