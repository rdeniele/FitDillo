import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { darkTheme, lightTheme, type Theme } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

const ThemeContext = createContext<Theme>(lightTheme);

export function resolveTheme(
  preference: ThemePreference,
  systemScheme: string | null | undefined,
): Theme {
  if (preference === 'dark') return darkTheme;
  if (preference === 'light') return lightTheme;
  return systemScheme === 'dark' ? darkTheme : lightTheme;
}

export function ThemeProvider({
  preference,
  children,
}: {
  preference: ThemePreference;
  children: ReactNode;
}) {
  const systemScheme = useColorScheme();
  const theme = resolveTheme(preference, systemScheme);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

/**
 * Builds theme-dependent styles once per theme. Define `factory` at module scope so its
 * identity is stable.
 */
export function useStyles<T>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}
