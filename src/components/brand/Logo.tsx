import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/design/theme';
import { fonts, spacing } from '@/design/tokens';

import { AppText } from '../ui/AppText';
import artwork from './artwork.json';

/**
 * The upper right stroke of the forward-leaning N opens into a single leaf.
 * Use the same silhouette at every size.
 * See docs/DESIGN_SYSTEM.md for the meaning of each part.
 */
export const LOGO_MARK_PATH = artwork.mark;

/** Below this the counters of the N close up. */
export const LOGO_MARK_MIN_SIZE = 20;

export interface LogoMarkProps {
  size?: number;
  /** Defaults to the theme accent (fern on light, its tint on dark). */
  color?: string;
}

/** Icon-only variation. */
export function LogoMark({ size = 32, color }: LogoMarkProps) {
  const { colors } = useTheme();
  return (
    <Svg
      width={Math.max(size, LOGO_MARK_MIN_SIZE)}
      height={Math.max(size, LOGO_MARK_MIN_SIZE)}
      viewBox="0 0 100 100"
      accessibilityLabel="NourishBase"
    >
      <Path fill={color ?? colors.accent} d={LOGO_MARK_PATH} />
    </Svg>
  );
}

export interface LogoProps {
  /** horizontal: mark beside the name. stacked: mark above the name. */
  layout?: 'horizontal' | 'stacked';
  size?: number;
  /** One color for mark and name. Defaults to accent mark with default text. */
  color?: string;
}

/** Combination mark: the N with the NourishBase wordmark. */
export function Logo({ layout = 'horizontal', size = 28, color }: LogoProps) {
  const { colors } = useTheme();
  const stacked = layout === 'stacked';
  return (
    <View
      style={[styles.lockup, stacked && styles.stacked, { gap: Math.round(size * 0.3) }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="NourishBase"
    >
      <LogoMark size={stacked ? size * 1.6 : size} color={color} />
      <AppText
        style={{
          fontFamily: fonts.display,
          fontSize: Math.round(size * 0.72),
          lineHeight: Math.round(size * 0.95),
          letterSpacing: -size * 0.02,
          color: color ?? colors.text,
        }}
      >
        NourishBase
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.xs },
  stacked: { flexDirection: 'column' },
});
