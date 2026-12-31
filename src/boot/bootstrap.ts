import { Platform } from 'react-native';
import { retireDailyAlerts } from './retireDailyAlerts';
import { openAppDatabase } from '@/db/client';
import { DatabaseTooNewError } from '@/db/migrate';
import { seedReferenceData } from '@/features/exercises/exerciseRepo';
import { loadProfile } from '@/features/profile/profileRepo';
import { useProfileStore } from '@/features/profile/profileStore';
import { getAllSettings } from '@/features/settings/settingsRepo';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { useActiveWorkoutStore } from '@/features/workout/activeWorkoutStore';
import { loadActiveWorkout } from '@/features/workout/workoutRepo';

/**
 * Everything that must be true before the first screen renders: the database is open and
 * migrated, reference data is present, and preferences plus any unfinished workout are
 * back in memory. Safe to call again after a failure.
 */
export async function bootstrap(): Promise<void> {
  const db = await openAppDatabase();
  await seedReferenceData(db);

  const profile = await loadProfile(db);
  const settings = await getAllSettings(db);
  const activeWorkout = await loadActiveWorkout(db);

  useProfileStore.setState({ profile });
  useSettingsStore.setState({ settings });
  await useActiveWorkoutStore.getState().hydrate(activeWorkout);
  if (Platform.OS !== 'web')
    void retireDailyAlerts(db, async (id) => {
      const api = await import('expo-notifications');
      await api.cancelScheduledNotificationAsync(id);
    }).catch(() => undefined);
}

/** A message a person can act on. Details stay out of it: they may include personal data. */
export function describeBootError(error: unknown): string {
  if (error instanceof DatabaseTooNewError) {
    return 'Your data was saved by a newer version of FitDillo. Update the app to open it.';
  }
  return 'FitDillo could not open your data. Check that the device has free storage, then try again.';
}
