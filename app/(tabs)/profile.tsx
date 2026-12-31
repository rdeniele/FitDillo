import { Disclosure } from '@/components/ui/Disclosure';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  ActionSheet,
  AppText,
  ErrorState,
  ListRow,
  Screen,
  SectionHeader,
  SegmentedControl,
} from '@/components/ui';
import type { ThemePreference } from '@/design/theme';
import { useActiveEnvironment } from '@/features/environments/hooks';
import { useProfile, useProfileStore } from '@/features/profile/profileStore';
import { goalLabel, type Profile } from '@/features/profile/types';
import { SETTING_KEYS } from '@/features/settings/settingsRepo';
import {
  REST_CHOICES,
  useDefaultRestSeconds,
  useSettingsStore,
} from '@/features/settings/settingsStore';
import { useWorkoutTotals } from '@/features/workout/hooks';
import { formatSeconds } from '@/lib/time';
import { formatNumber, fromCm, fromKg } from '@/lib/units';

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function describeProfile(profile: Profile): string {
  const parts = [
    profile.birthYear ? `${new Date().getFullYear() - profile.birthYear} years` : null,
    profile.heightCm
      ? `${formatNumber(fromCm(profile.heightCm, profile.lengthUnit), 1)} ${profile.lengthUnit}`
      : null,
    profile.weightKg
      ? `${formatNumber(fromKg(profile.weightKg, profile.weightUnit), 1)} ${profile.weightUnit}`
      : null,
    ...profile.goals.map(goalLabel),
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Nothing added yet';
}

export default function ProfileScreen() {
  const router = useRouter();
  const profile = useProfile();
  const environment = useActiveEnvironment();
  const totals = useWorkoutTotals();
  const defaultRest = useDefaultRestSeconds();
  const foodKey = SETTING_KEYS.module('nutrition');
  const food = useSettingsStore((s) => s.settings[foodKey] === 'on');
  const [restOpen, setRestOpen] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  // Settings change in place; if a write fails the control stays where it was.
  const save = (action: Promise<void>) => {
    setSaveFailed(false);
    action.catch(() => setSaveFailed(true));
  };
  const updateProfile = (patch: Partial<Profile>) => save(useProfileStore.getState().update(patch));

  return (
    <Screen insideTabs testID="profile-screen">
      <AppText variant="display" accessibilityRole="header">
        Profile
      </AppText>

      {saveFailed && <ErrorState message="That change could not be saved. Try again." />}

      <View>
        <ListRow
          title={profile.name ? profile.name + ' · Fitness profile' : 'Fitness profile'}
          subtitle={describeProfile(profile)}
          onPress={() => router.push('/onboarding')}
          accessibilityLabel="Edit your details and goals"
          testID="profile-edit"
        />
        <ListRow
          title="Where you train"
          subtitle={environment ? environment.name : 'Not set'}
          onPress={() => router.push('/environments')}
        />
      </View>

      <ListRow
        title="My fitness plan"
        testID="profile-plan"
        subtitle="Workouts, nutrition and progress"
        onPress={() => router.push('/fitness-plan')}
      />
      <ListRow
        title="Check-ins"
        subtitle="Measurements and private photos"
        onPress={() => router.push('/check-ins')}
      />
      <Disclosure label="Units and workout settings" menu>
        <SegmentedControl
          label="Weight unit"
          value={profile.weightUnit}
          onChange={(weightUnit) => updateProfile({ weightUnit })}
          options={[
            { value: 'kg', label: 'Kilograms' },
            { value: 'lb', label: 'Pounds' },
          ]}
        />
        <SegmentedControl
          label="Distance unit"
          value={profile.distanceUnit}
          onChange={(distanceUnit) => updateProfile({ distanceUnit })}
          options={[
            { value: 'km', label: 'Kilometres' },
            { value: 'mi', label: 'Miles' },
          ]}
        />

        <ListRow
          title="Default rest between sets"
          subtitle={defaultRest === 0 ? 'Off' : formatSeconds(defaultRest)}
          onPress={() => setRestOpen(true)}
          testID="profile-rest"
        />
      </Disclosure>
      <SectionHeader title="Nutrition Tracker" />
      <SegmentedControl
        label="Nutrition tab"
        value={food ? 'on' : 'off'}
        options={[
          { label: 'Hidden', value: 'off' },
          { label: 'Show Nutrition', value: 'on' },
        ]}
        onChange={(value) => save(useSettingsStore.getState().set(foodKey, value))}
      />
      <AppText variant="caption" tone="muted">
        Hiding Nutrition keeps meal and water history on this device.
      </AppText>
      <SectionHeader title="Appearance" />
      <SegmentedControl
        label="Theme"
        value={profile.theme}
        onChange={(theme) => updateProfile({ theme })}
        options={THEME_OPTIONS}
      />

      <SectionHeader title="Your data" />
      <ListRow title="Privacy and backups" onPress={() => router.push('/privacy')} />
      <AppText tone="muted">
        {totals.data
          ? `${totals.data.workouts} workouts and ${totals.data.sets} sets logged. `
          : ''}
        Your diary stays on this device. Clearing the app&apos;s data or uninstalling it removes
        your log.
      </AppText>

      <AppText variant="caption" tone="muted">
        FitDillo by ACQRON · version {Constants.expoConfig?.version ?? '0.1.0'}
      </AppText>

      <ActionSheet
        visible={restOpen}
        title="Default rest between sets"
        onClose={() => setRestOpen(false)}
        actions={REST_CHOICES.map((seconds) => ({
          label: seconds === 0 ? 'Off' : formatSeconds(seconds),
          selected: seconds === defaultRest,
          onPress: () =>
            save(useSettingsStore.getState().set(SETTING_KEYS.defaultRestSeconds, String(seconds))),
        }))}
      />
    </Screen>
  );
}
