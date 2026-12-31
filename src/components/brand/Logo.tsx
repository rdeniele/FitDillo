import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/design/theme';
import { brand, fonts, spacing } from '@/design/tokens';

import { AppText } from '../ui/AppText';
import artwork from './artwork.json';

const palette: Record<string, string> = {
  ink: brand.pine,
  cream: '#F7F8F4',
  green: brand.fern,
  gold: brand.mango,
};
export const LOGO_MARK_MIN_SIZE = 26;

export function Dillo({ reverse = false }: { reverse?: boolean }) {
  return (
    <>
      {reverse && (
        <Path d={artwork.mark} stroke={palette.cream} strokeWidth={6} strokeLinejoin="round" />
      )}
      <Path d={artwork.mark} fill={brand.pine} />
      {artwork.details.map(([role, d]) => (
        <Path key={d} d={d} fill={palette[role!]} />
      ))}
    </>
  );
}

export function LogoMark({ size = 32, reverse }: { size?: number; reverse?: boolean }) {
  const theme = useTheme();
  const span = Math.max(size, LOGO_MARK_MIN_SIZE);
  return (
    <Svg width={span} height={span} viewBox="-4 -4 168 168" accessibilityLabel="FitDillo">
      <Dillo reverse={reverse ?? theme.name === 'dark'} />
    </Svg>
  );
}

export interface LogoProps {
  /** horizontal: mark beside the name. stacked: mark above the name. */
  layout?: 'horizontal' | 'stacked';
  size?: number;
  /** Optional text color. */
  color?: string;
}

/** Combination mark: Dillo with the FitDillo wordmark. */
export function Logo({ layout = 'horizontal', size = 28, color }: LogoProps) {
  const { colors } = useTheme();
  const stacked = layout === 'stacked';
  return (
    <View
      style={[styles.lockup, stacked && styles.stacked, { gap: Math.round(size * 0.23) }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="FitDillo"
    >
      <LogoMark size={stacked ? size * 1.6 : size * 1.28} />
      <AppText
        style={{
          fontFamily: fonts.display,
          fontSize: Math.round(size * 0.8),
          lineHeight: Math.round(size * 1.09),
          letterSpacing: -size * 0.02,
          color: color ?? colors.text,
        }}
      >
        FitDillo
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.xs },
  stacked: { flexDirection: 'column' },
});
