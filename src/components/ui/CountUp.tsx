import { useEffect } from 'react';
import { Platform, TextInput } from 'react-native';
import Animated, {
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/design/theme';
import { typeScale, motion } from '@/design/tokens';
import { AppText } from './AppText';
const Display = Animated.createAnimatedComponent(TextInput);
export function CountUp({ value, fromZero = false }: { value: number; fromZero?: boolean }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const number = useSharedValue(fromZero && !reduced ? 0 : value);
  useEffect(() => {
    number.set(reduced ? value : withTiming(value, { duration: motion.successMs }));
  }, [number, value, reduced]);
  const props = useAnimatedProps(() => ({
    text: String(Math.round(number.get())),
    editable: false,
  }));
  if (reduced || Platform.OS === 'web')
    return (
      <AppText variant="title" tabular>
        {value}
      </AppText>
    );
  return (
    <Display
      animatedProps={props}
      defaultValue={String(value)}
      editable={false}
      pointerEvents="none"
      accessible={false}
      underlineColorAndroid="transparent"
      style={{ ...typeScale.title, padding: 0, color: colors.text, fontVariant: ['tabular-nums'] }}
    />
  );
}
