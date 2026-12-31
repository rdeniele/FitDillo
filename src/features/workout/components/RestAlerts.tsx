import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { AppText, Button } from '@/components/ui';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { useActiveWorkoutStore } from '../activeWorkoutStore';

const alertsKey = 'workout.restAlerts';
const identifier = 'nourishbase-rest';
const channelId = 'rest';

async function ask() {
  const api = await import('expo-notifications');
  if (Platform.OS === 'android')
    await api.setNotificationChannelAsync(channelId, {
      name: 'End of rest',
      importance: api.AndroidImportance.HIGH,
    });
  const permissions = await api.requestPermissionsAsync();
  if (!permissions.granted) throw Error('Permission denied');
}

// Serialize native calls so rapid adjustments cannot leave an older timer scheduled.
let queue = Promise.resolve();
function synchronize() {
  const job = queue.then(async () => {
    const api = await import('expo-notifications');
    await api.cancelScheduledNotificationAsync(identifier);
    const end = useActiveWorkoutStore.getState().workout?.restEndsAt;
    if (!end || end <= Date.now() || useSettingsStore.getState().settings[alertsKey] !== 'on')
      return;
    if (!(await api.getPermissionsAsync()).granted) throw Error('Permission denied');
    if (end <= Date.now()) return;
    await api.scheduleNotificationAsync({
      identifier,
      content: { title: 'FitDillo', body: 'Rest timer finished.', sound: 'default' },
      trigger: { type: api.SchedulableTriggerInputTypes.DATE, date: new Date(end), channelId },
    });
  });
  queue = job.catch(() => undefined);
  return job;
}

export function RestAlerts() {
  const enabled = useSettingsStore((s) => s.settings[alertsKey] === 'on');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return;
    function update() {
      void synchronize().then(
        () => setFailed(false),
        () => setFailed(true),
      );
    }
    update();
    // Finish and discard can navigate away before React renders a cleared workout.
    return useActiveWorkoutStore.subscribe((next, previous) => {
      if (!next.workout || next.workout.restEndsAt !== previous.workout?.restEndsAt) update();
    });
  }, [enabled]);

  if (Platform.OS === 'web') return null;
  async function toggle() {
    setBusy(true);
    setFailed(false);
    try {
      if (!enabled) await ask();
      await useSettingsStore.getState().set(alertsKey, enabled ? 'off' : 'on');
      if (enabled) await synchronize();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        compact
        variant="ghost"
        label={enabled ? 'Turn off background rest alerts' : 'Enable background rest alerts'}
        disabled={busy}
        onPress={() => void toggle()}
      />
      {failed && (
        <AppText accessibilityRole="alert">
          Could not update alerts. Check notification permissions and try again.
        </AppText>
      )}
    </>
  );
}

// Ending from the tab bar can happen when the workout route is unmounted.
export function clearEndedRestAlert() {
  if (Platform.OS !== 'web' && useSettingsStore.getState().settings[alertsKey] === 'on') {
    void synchronize().catch(() => undefined);
  }
}
