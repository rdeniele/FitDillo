/**
 * FitDillo design tokens. The reasoning behind each choice lives in
 * docs/DESIGN_SYSTEM.md. Contrast between text pairs is enforced by tokens.test.ts.
 */

/** The only three brand colors. Everything else is a neutral. */
export const brand = {
  pine: '#103D32',
  fern: '#217459',
  mango: '#FFCB56',
} as const;

export interface ThemeColors {
  /** Page background: the 60% neutral. */
  background: string;
  /** Raised or grouped content. */
  surface: string;
  /** Pressed rows, filled inputs, unselected chips. */
  surfaceMuted: string;
  /** Hairline dividers. Decorative, so not held to 3:1. */
  border: string;
  /** Outlines of interactive controls. At least 3:1 against surface and background. */
  borderStrong: string;
  text: string;
  textMuted: string;
  /** Pine brand surface (hero, splash): the 30% color. */
  brand: string;
  onBrand: string;
  onBrandMuted: string;
  /** Selected and interactive text: fern in light, its tint in dark. */
  accent: string;
  onAccent: string;
  /** Mango: the 10% pop reserved for the primary action and "today". */
  highlight: string;
  onHighlight: string;
  danger: string;
  scrim: string;
  glass: string;
  glint: string;
}

export interface Theme {
  name: 'light' | 'dark';
  colors: ThemeColors;
}

export const lightTheme: Theme = {
  name: 'light',
  colors: {
    glass: 'rgba(255,255,255,0.94)',
    glint: 'rgba(255,255,255,0.82)',
    background: '#F7F8F4',
    surface: '#FFFFFF',
    surfaceMuted: '#ECEFE8',
    border: '#DCE3DD',
    borderStrong: '#7E8F87',
    text: '#142C25',
    textMuted: '#52635C',
    brand: brand.pine,
    onBrand: '#FFFFFF',
    onBrandMuted: '#D5E6DC',
    accent: brand.fern,
    onAccent: '#FFFFFF',
    highlight: brand.mango,
    onHighlight: brand.pine,
    danger: '#AE332A',
    scrim: 'rgba(9, 24, 19, 0.55)',
  },
};

export const darkTheme: Theme = {
  name: 'dark',
  colors: {
    glass: 'rgba(23,38,31,0.96)',
    glint: 'rgba(255,255,255,0.12)',
    background: '#0E1A16',
    surface: '#17261F',
    surfaceMuted: '#21342B',
    border: '#2C4037',
    borderStrong: '#6F877C',
    text: '#F2F7F3',
    textMuted: '#A9BDB4',
    brand: brand.pine,
    onBrand: '#FFFFFF',
    onBrandMuted: '#D5E6DC',
    accent: '#8FE3BE',
    onAccent: '#0B2A21',
    highlight: brand.mango,
    onHighlight: brand.pine,
    danger: '#FFABA0',
    scrim: 'rgba(0, 0, 0, 0.6)',
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

/** One shape repeated everywhere: a modestly rounded rectangle. Circles mean "done". */
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 999 } as const;

/** Static shadows. Keep scrolling rows flat and reserve depth for raised surfaces. */
export const depth = {
  raised: {
    shadowColor: '#06261D',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    shadowOpacity: 0.09,
    elevation: 2,
  },
  floating: {
    shadowColor: '#031B14',
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    shadowOpacity: 0.16,
    elevation: 6,
  },
} as const;

/** Minimum touch target (Android 48dp, above the iOS 44pt minimum). */
export const touchTarget = 48;

/** Content never grows wider than this on tablets and web. */
export const maxContentWidth = 600;

export const fonts = {
  display: 'Manrope_800ExtraBold',
  heading: 'Manrope_700Bold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodyStrong: 'Inter_600SemiBold',
} as const;

/**
 * Each level is clearly different from the next, not just slightly larger.
 * Body stays at 16 with 1.5 leading; captions are fine print and never carry key content.
 */
export const typeScale = {
  display: { fontFamily: fonts.display, fontSize: 32, lineHeight: 40, letterSpacing: -0.9 },
  title: { fontFamily: fonts.display, fontSize: 25, lineHeight: 32, letterSpacing: -0.6 },
  heading: { fontFamily: fonts.heading, fontSize: 19, lineHeight: 28, letterSpacing: -0.3 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, letterSpacing: 0 },
  bodyStrong: { fontFamily: fonts.bodyStrong, fontSize: 16, lineHeight: 24, letterSpacing: 0 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, letterSpacing: 0 },
  labelStrong: { fontFamily: fonts.bodyStrong, fontSize: 14, lineHeight: 20, letterSpacing: 0 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 20, letterSpacing: 0 },
  /** Timers and large readouts. */
  numeric: { fontFamily: fonts.display, fontSize: 40, lineHeight: 48, letterSpacing: -1 },
} as const;

export type TextVariant = keyof typeof typeScale;

/** Motion: short, and only where it gives feedback. See docs/DESIGN_SYSTEM.md. */
export const motion = {
  pressScale: 0.97,
  pressDurationMs: 120,
  holdMs: 650,
  enterMs: 160,
  successMs: 280,
  sheetMs: 240,
  progressMs: 180,
  snapMs: 300,
} as const;
