import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { bootstrap, describeBootError } from '@/boot/bootstrap';
import { DeviceGate } from '@/components/DeviceGate';
import { LogoMark } from '@/components/brand/Logo';
import { Launch } from '@/components/brand/Launch';
import { AppText, Button, Screen } from '@/components/ui';
import { ThemeProvider, useTheme } from '@/design/theme';
import { useProfileStore } from '@/features/profile/profileStore';
import { useActiveWorkoutStore } from '@/features/workout/activeWorkoutStore';
import { queryClient } from '@/lib/query';

// Hand off the native mark to the in-app illustration on its first layout.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);
const reveal = () => void SplashScreen.hideAsync().catch(() => undefined);

type BootState = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_700Bold,
    Manrope_800ExtraBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const [boot, setBoot] = useState<BootState>({ status: 'loading' });
  const themePreference = useProfileStore((state) => state.profile.theme);

  const start = useCallback(() => {
    bootstrap().then(
      () => setBoot({ status: 'ready' }),
      (error: unknown) => setBoot({ status: 'error', message: describeBootError(error) }),
    );
  }, []);
  useEffect(start, [start]);

  // If the fonts fail to load the app still works, falling back to the system typeface.
  const fontsSettled = fontsLoaded || fontError !== null;
  const settled = fontsSettled && boot.status !== 'loading';
  const [launched, setLaunched] = useState(false);
  const finishLaunch = useCallback(() => {
    reveal();
    setLaunched(true);
  }, []);

  // Typed-but-unsaved set values are written the moment the app leaves the foreground.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void useActiveWorkoutStore.getState().flush();
    });
    return () => subscription.remove();
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider preference={themePreference}>
            {launched && settled ? <ThemedChrome /> : <StatusBar style="light" />}
            {!settled ? null : boot.status === 'error' ? (
              <Screen>
                <LogoMark size={40} />
                <AppText variant="title" accessibilityRole="header">
                  FitDillo could not start
                </AppText>
                <AppText tone="muted">{boot.message}</AppText>
                <Button
                  label="Try again"
                  variant="primary"
                  onPress={() => {
                    setBoot({ status: 'loading' });
                    start();
                  }}
                />
              </Screen>
            ) : (
              <DeviceGate>
                <AppStack />
              </DeviceGate>
            )}
            {(!launched || !settled) && (
              <Launch
                ready={settled}
                fontsReady={fontsSettled}
                onComplete={finishLaunch}
                onLayout={reveal}
              />
            )}
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Status bar icons and the window background follow the resolved theme. */
function ThemedChrome() {
  const { name, colors } = useTheme();
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
  }, [colors.background]);
  return <StatusBar style={name === 'dark' ? 'light' : 'dark'} />;
}

function AppStack() {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        // Platform transitions by default; no transition when motion is reduced.
        animation: reduceMotion ? 'none' : 'default',
      }}
    />
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
