import { contrastRatio } from './contrast';
import { darkTheme, lightTheme, typeScale, type Theme, type ThemeColors } from './tokens';

type ColorName = keyof ThemeColors;

/** Text on the surface it is actually drawn on. Body text needs 4.5:1. */
const textPairs: [foreground: ColorName, background: ColorName][] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text', 'surfaceMuted'],
  ['textMuted', 'background'],
  ['textMuted', 'surface'],
  ['textMuted', 'surfaceMuted'],
  ['accent', 'background'],
  ['accent', 'surface'],
  ['accent', 'surfaceMuted'],
  ['onAccent', 'accent'],
  ['onHighlight', 'highlight'],
  ['onBrand', 'brand'],
  ['onBrandMuted', 'brand'],
  ['danger', 'background'],
  ['danger', 'surface'],
];

/** Control outlines are non-text UI and need 3:1. */
const outlinePairs: [foreground: ColorName, background: ColorName][] = [
  ['borderStrong', 'background'],
  ['borderStrong', 'surface'],
];

describe.each<Theme>([lightTheme, darkTheme])('$name theme contrast', (theme) => {
  it.each(textPairs)('%s on %s is at least 4.5:1', (foreground, background) => {
    const ratio = contrastRatio(theme.colors[foreground], theme.colors[background]);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  it.each(outlinePairs)('%s on %s is at least 3:1', (foreground, background) => {
    const ratio = contrastRatio(theme.colors[foreground], theme.colors[background]);
    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});

describe('type scale', () => {
  it('keeps body text at 16 or larger with comfortable leading', () => {
    expect(typeScale.body.fontSize).toBeGreaterThanOrEqual(16);
    const leading = typeScale.body.lineHeight / typeScale.body.fontSize;
    expect(leading).toBeGreaterThanOrEqual(1.4);
    expect(leading).toBeLessThanOrEqual(1.6);
  });

  it('uses no more than two typefaces', () => {
    const families = new Set(
      Object.values(typeScale).map((style) => style.fontFamily.split('_')[0]),
    );
    expect(families.size).toBeLessThanOrEqual(2);
  });
});
