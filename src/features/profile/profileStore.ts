import { create } from 'zustand';

import { getDb } from '@/db/client';

import { saveProfile } from './profileRepo';
import { DEFAULT_PROFILE, type Profile } from './types';

interface ProfileState {
  profile: Profile;
  /**
   * Applies a change and saves it. The screen updates only after the save succeeds, so
   * what is shown is always what is stored. Rejects if the save fails.
   */
  update: (patch: Partial<Profile>) => Promise<void>;
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profile: DEFAULT_PROFILE,
  update: async (patch) => {
    const next = { ...get().profile, ...patch };
    await saveProfile(getDb(), next);
    set({ profile: next });
  },
}));

export const useProfile = () => useProfileStore((state) => state.profile);
