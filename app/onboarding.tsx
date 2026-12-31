import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import {
  AppText,
  Button,
  ChipGroup,
  ErrorState,
  Screen,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { getDb } from '@/db/client';
import {
  ENVIRONMENT_KINDS,
  environmentKindLabel,
  saveEnvironment,
  type EnvironmentKind,
} from '@/features/environments/environmentRepo';
import { useEnvironments } from '@/features/environments/hooks';
import { EQUIPMENT } from '@/features/exercises/catalog';
import {
  fromDetailsForm,
  profileDetailsSchema,
  toDetailsForm,
  type ProfileDetailsForm,
} from '@/features/profile/profileForm';
import { useProfile, useProfileStore } from '@/features/profile/profileStore';
import { GOALS, type GoalId } from '@/features/profile/types';
import { useGoBack } from '@/lib/navigation';
import { queryClient, queryKeys } from '@/lib/query';

type Step = 'details' | 'goals' | 'environment';

const STEP_TITLES: Record<Step, string> = {
  details: 'Your details',
  goals: 'What are you training for?',
  environment: 'Where do you train?',
};

const GOAL_OPTIONS = GOALS.map((goal) => ({ value: goal.id, label: goal.label }));
const KIND_OPTIONS = ENVIRONMENT_KINDS.map((kind) => ({ value: kind.id, label: kind.label }));
const EQUIPMENT_OPTIONS = EQUIPMENT.map((item) => ({ value: item.id, label: item.name }));

const toggled = <T,>(list: readonly T[], item: T): T[] =>
  list.includes(item) ? list.filter((other) => other !== item) : [...list, item];

/**
 * Short and optional. Used for first-time setup and later to edit the same details.
 * Nothing here is required, and every step can be skipped.
 */
export default function OnboardingScreen() {
  const goBack = useGoBack();
  const profile = useProfile();
  const environments = useEnvironments();
  const firstTime = profile.onboardedAt === null;
  // The first environment is created here; after that they are managed on their own screen.
  const steps: Step[] =
    environments.data?.length === 0 ? ['details', 'goals', 'environment'] : ['details', 'goals'];

  const [stepIndex, setStepIndex] = useState(0);
  const [goals, setGoals] = useState<GoalId[]>(profile.goals);
  const [kind, setKind] = useState<EnvironmentKind | null>(null);
  const [equipmentIds, setEquipmentIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [demo, setDemo] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const { control, handleSubmit } = useForm<ProfileDetailsForm>({
    resolver: zodResolver(profileDetailsSchema),
    defaultValues: toDetailsForm(profile, new Date().getFullYear()),
    mode: 'onBlur',
  });
  const [weightUnit, lengthUnit] = useWatch({ control, name: ['weightUnit', 'lengthUnit'] });

  const step = steps[Math.min(stepIndex, steps.length - 1)] ?? 'details';
  const isLastStep = stepIndex >= steps.length - 1;

  const run = async (work: () => Promise<void>) => {
    setSaving(true);
    setSaveFailed(false);
    try {
      await work();
      goBack();
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const saveAll = (details: ProfileDetailsForm) =>
    run(async () => {
      let activeEnvironmentId = profile.activeEnvironmentId;
      if (steps.includes('environment') && kind) {
        activeEnvironmentId = await saveEnvironment(getDb(), {
          name: environmentKindLabel(kind),
          kind,
          equipmentIds,
        });
        await queryClient.invalidateQueries({ queryKey: queryKeys.environments });
      }
      await useProfileStore.getState().update({
        ...fromDetailsForm(details, new Date().getFullYear()),
        goals,
        activeEnvironmentId,
        onboardedAt: profile.onboardedAt ?? Date.now(),
      });
    });

  const skip = () => run(() => useProfileStore.getState().update({ onboardedAt: Date.now() }));

  // Details are validated before leaving the first step and again on the final save.
  const next = handleSubmit((details) =>
    isLastStep ? saveAll(details) : setStepIndex(stepIndex + 1),
  );

  return (
    <Screen
      title={`Profile · ${stepIndex + 1} of ${steps.length}`}
      onBack={() => (stepIndex > 0 ? setStepIndex(stepIndex - 1) : goBack())}
      testID="onboarding-screen"
      footer={
        <>
          {saveFailed && <ErrorState message="Your profile could not be saved. Try again." />}
          <Button
            variant="primary"
            label={isLastStep ? 'Save' : 'Continue'}
            loading={saving}
            onPress={() => void next()}
            testID="onboarding-next"
          />
          {firstTime && (
            <Button
              variant="ghost"
              label="Skip for now"
              disabled={saving}
              onPress={() => void skip()}
              testID="onboarding-skip"
            />
          )}
        </>
      }
    >
      <AppText variant="title" accessibilityRole="header">
        {STEP_TITLES[step]}
      </AppText>

      {step === 'details' && (
        <>
          <AppText tone="muted">Everything here is optional and stays on this device.</AppText>
          {__DEV__ && firstTime && steps.includes('environment') && (
            <Button
              label="Use demo home gym"
              variant="ghost"
              onPress={() => {
                setGoals(['muscle', 'strength']);
                setDemo(true);
                setKind('home');
                setEquipmentIds(['dumbbells', 'bench', 'pullup_bar', 'rings', 'ab_wheel']);
              }}
            />
          )}
          {__DEV__ && demo && (
            <AppText variant="caption" tone="muted">
              Demo selections are ready to edit in Goals and Equipment.
            </AppText>
          )}
          <Controller
            control={control}
            name="name"
            render={({ field, fieldState }) => (
              <TextField
                label="Name"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                autoCapitalize="words"
                maxLength={40}
                testID="profile-name"
              />
            )}
          />
          <Controller
            control={control}
            name="age"
            render={({ field, fieldState }) => (
              <TextField
                label="Age"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                keyboardType="number-pad"
                maxLength={3}
                suffix="years"
                testID="profile-age"
              />
            )}
          />
          <Controller
            control={control}
            name="lengthUnit"
            render={({ field }) => (
              <SegmentedControl
                label="Height unit"
                value={field.value}
                onChange={field.onChange}
                options={[
                  { value: 'cm', label: 'Centimetres' },
                  { value: 'in', label: 'Inches' },
                ]}
              />
            )}
          />
          <Controller
            control={control}
            name="height"
            render={({ field, fieldState }) => (
              <TextField
                label="Height"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                keyboardType="decimal-pad"
                maxLength={6}
                suffix={lengthUnit}
                testID="profile-height"
              />
            )}
          />
          <Controller
            control={control}
            name="weightUnit"
            render={({ field }) => (
              <SegmentedControl
                label="Weight unit"
                value={field.value}
                onChange={field.onChange}
                options={[
                  { value: 'kg', label: 'Kilograms' },
                  { value: 'lb', label: 'Pounds' },
                ]}
              />
            )}
          />
          <Controller
            control={control}
            name="weight"
            render={({ field, fieldState }) => (
              <TextField
                label="Body weight"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                keyboardType="decimal-pad"
                maxLength={6}
                suffix={weightUnit}
                testID="profile-weight"
              />
            )}
          />
        </>
      )}

      {step === 'goals' && (
        <>
          <AppText tone="muted">
            Choose any that apply. You can change them whenever you like.
          </AppText>
          <ChipGroup
            label="Goals"
            options={GOAL_OPTIONS}
            selected={goals}
            onToggle={(goal) => setGoals(toggled(goals, goal))}
          />
        </>
      )}

      {step === 'environment' && (
        <>
          <AppText tone="muted">
            Used to show exercises you can do there. You can add more places later.
          </AppText>
          <ChipGroup
            label="Kind of place"
            options={KIND_OPTIONS}
            selected={kind ? [kind] : []}
            onToggle={(value) => setKind(kind === value ? null : value)}
          />
          {kind && kind !== 'bodyweight' && (
            <>
              <AppText variant="bodyStrong">What is available there?</AppText>
              <AppText variant="label" tone="muted">
                Bodyweight exercises are always included.
              </AppText>
              <ChipGroup
                label="Available equipment"
                options={EQUIPMENT_OPTIONS}
                selected={equipmentIds}
                onToggle={(id) => setEquipmentIds(toggled(equipmentIds, id))}
              />
            </>
          )}
        </>
      )}
    </Screen>
  );
}
