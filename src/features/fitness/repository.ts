import type { Database } from '@/db/types';
import { writeProfile } from '../profile/profileRepo';
import type { Profile } from '../profile/types';
import { writeEnvironment, type TrainingEnvironment } from '../environments/environmentRepo';
import { setSetting } from '../settings/settingsRepo';
import { profileKey, preferences, type Preferences } from './model';

export async function saveFitness(
  db: Database,
  profile: Profile,
  details: Preferences,
  newPlace?: Omit<TrainingEnvironment, 'id'>,
) {
  const raw = JSON.stringify(preferences.parse(details));
  return db.transaction(async (tx) => {
    const activeEnvironmentId = newPlace
      ? await writeEnvironment(tx, newPlace)
      : profile.activeEnvironmentId;
    const next = { ...profile, activeEnvironmentId };
    await writeProfile(tx, next);
    await setSetting(tx, profileKey, raw);
    return { profile: next, raw };
  });
}
