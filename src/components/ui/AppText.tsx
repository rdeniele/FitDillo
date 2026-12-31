import { Text, type TextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/design/theme';
import { typeScale, type TextVariant, type ThemeColors } from '@/design/tokens';

export type TextTone =
  | 'default'
  | 'muted'
  | 'accent'
  | 'danger'
  | 'onBrand'
  | 'onBrandMuted'
  | 'onHighlight'
  | 'onAccent';

const toneColor: Record<TextTone, keyof ThemeColors> = {
  default: 'text',
  muted: 'textMuted',
  accent: 'accent',
  danger: 'danger',
  onBrand: 'onBrand',
  onBrandMuted: 'onBrandMuted',
  onHighlight: 'onHighlight',
  onAccent: 'onAccent',
};

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
  align?: TextStyle['textAlign'];
  /** Equal-width digits, for columns of numbers and running timers. */
  tabular?: boolean;
}

/** The only component that should render text, so type and color stay on the scale. */
export function AppText({
  variant = 'body',
  tone = 'default',
  align,
  tabular,
  style,
  ...rest
}: AppTextProps) {
  const { colors } = useTheme();
  return (
    <Text
      // Text may grow with the system font size, capped so fixed rows do not break.
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[
        typeScale[variant],
        { color: colors[toneColor[tone]], textAlign: align },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
