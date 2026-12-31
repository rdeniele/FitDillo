import { StyleSheet } from 'react-native';

import { useTheme } from '@/design/theme';
import { radius, touchTarget, type ThemeColors } from '@/design/tokens';

import type { Icon } from './icons';
import { PressableScale } from './PressableScale';

export interface IconButtonProps {
  icon: Icon;
  /** Read by screen readers; icon-only controls always need one. */
  label: string;
  onPress: () => void;
  tone?: 'default' | 'muted' | 'accent' | 'danger';
  weight?: 'regular' | 'bold' | 'fill';
  disabled?: boolean;
  selected?: boolean;
  testID?: string;
}

const toneColor: Record<NonNullable<IconButtonProps['tone']>, keyof ThemeColors> = {
  default: 'text',
  muted: 'textMuted',
  accent: 'accent',
  danger: 'danger',
};

export function IconButton({
  icon: IconComponent,
  label,
  onPress,
  tone = 'default',
  weight = 'regular',
  disabled,
  selected,
  testID,
}: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={styles.target}
    >
      <IconComponent size={24} color={colors[toneColor[tone]]} weight={weight} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  target: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
