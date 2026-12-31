import { type ReactNode, useState } from 'react';
import { Platform } from 'react-native';
import { authenticateAsync, isEnrolledAsync } from 'expo-local-authentication';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { AppText, Button, Screen } from '@/components/ui';

const lockKey = 'privacy.deviceLock';
function useLocked() {
  return useSettingsStore((s) => s.settings[lockKey] === 'on' && Platform.OS !== 'web');
}
function Prompt({ label, success }: { label: string; success: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function ask() {
    setBusy(true);
    setFailed(false);
    try {
      if (!(await isEnrolledAsync())) throw Error('No device lock');
      const result = await authenticateAsync({
        promptMessage: 'Unlock FitDillo',
        disableDeviceFallback: false,
      });
      if (!result.success) throw Error('Locked');
      await success();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button label={label} disabled={busy} onPress={() => void ask()} />
      {failed && (
        <AppText accessibilityRole="alert">
          Could not verify. Check device security settings and try again.
        </AppText>
      )}
    </>
  );
}
export function DeviceGate({ children }: { children: ReactNode }) {
  const locked = useLocked();
  const [unlocked, setUnlocked] = useState(!locked);
  if (unlocked || !locked) return <>{children}</>;
  return (
    <Screen>
      <AppText variant="display">FitDillo</AppText>
      <Prompt label="Unlock" success={async () => setUnlocked(true)} />
    </Screen>
  );
}
export function DeviceLockSetting() {
  const locked = useLocked();
  if (Platform.OS === 'web') return null;
  return (
    <>
      <AppText>
        Verify your identity on cold launch using device security. Returning from the background
        stays unlocked. Keep device authentication available and save a backup first.
      </AppText>
      <Prompt
        label={locked ? 'Disable launch lock' : 'Enable launch lock'}
        success={() => useSettingsStore.getState().set(lockKey, locked ? 'off' : 'on')}
      />
    </>
  );
}
