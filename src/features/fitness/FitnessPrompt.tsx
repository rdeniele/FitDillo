import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppText, IconButton, PressableScale } from '@/components/ui';
import { XIcon, TargetIcon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { useSettingsStore } from '../settings/settingsStore';
import { useFitness } from './store';
import { profileKey } from './model';

export function FitnessPrompt() {
  const { input, stale, current } = useFitness();
  const { profile, p } = input;
  const { colors } = useTheme();
  const router = useRouter();
  const [error, fail] = useState(false);
  const incomplete =
    !p.activity ||
    !p.experience ||
    p.days === undefined ||
    !p.minutes ||
    !profile.goals.length ||
    !p.budget ||
    (!p.skipNutrition && (!profile.heightCm || !profile.weightKg || !profile.birthYear));
  const setup = incomplete && !stale && !current;
  if (p.dismissed || current?.status === 'dismissed' || (!stale && current?.status === 'accepted'))
    return null;
  const title = setup
    ? profile.onboardedAt
      ? 'Complete your fitness profile'
      : 'Set up your profile'
    : stale
      ? 'Review plan changes'
      : 'Explore your fitness plan';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <TargetIcon size={24} color={colors.accent} />
      <PressableScale
        style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}
        accessibilityLabel={title}
        testID={setup ? 'today-setup' : 'today-plan'}
        onPress={() => router.push(setup ? '/onboarding' : '/fitness-plan?tab=plan')}
      >
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText tone="muted" variant="caption">
          {error
            ? 'Could not hide reminder. Try again.'
            : setup
              ? 'Optional · Tailor training and meals'
              : 'Training days, meal ideas and recovery'}
        </AppText>
      </PressableScale>
      <IconButton
        icon={XIcon}
        label="Dismiss reminder"
        onPress={() =>
          void useSettingsStore
            .getState()
            .set(profileKey, JSON.stringify({ ...p, dismissed: true }))
            .catch(() => fail(true))
        }
      />
    </View>
  );
}
