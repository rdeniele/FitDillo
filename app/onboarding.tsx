import { Measurement } from '@/components/QuickValues';
import { formatNumber, parseDecimal, fromCm, toCm, fromKg, toKg } from '@/lib/units';
import { View } from 'react-native';
import { LogoMark } from '@/components/brand/Logo';
import { Meter, Reveal } from '@/components/ui/Feedback';
import { BarbellIcon, ForkKnifeIcon, UserIcon, CalendarDotsIcon } from '@/components/ui/icons';
import { Choices, Tip } from '@/features/fitness/Choices';
import { saveFitness } from '@/features/fitness/repository';
import {
  activities,
  levels,
  builds,
  budgets,
  diets,
  profileKey,
  type Preferences,
} from '@/features/fitness/model';
import { useFitness } from '@/features/fitness/store';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { hapticSuccess, hapticTick, hapticWarning } from '@/lib/haptics';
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

const steps = ['details', 'goals', 'environment', 'body', 'activity', 'frequency', 'food'] as const;
type Step = (typeof steps)[number];

const STEP_TITLES: Record<Step, string> = {
  body: 'How would you describe your build?',
  activity: 'Your daily activity',
  frequency: 'Your training week',
  food: 'Food and budget',
  details: 'Your details',
  goals: 'What are you training for?',
  environment: 'Where do you train?',
};

const GOAL_OPTIONS = GOALS.map((goal) => ({ value: goal.id, label: goal.label }));
const KIND_OPTIONS = ENVIRONMENT_KINDS.map((kind) => ({
  value: kind.id,
  label: kind.id === 'other' ? 'Mixed' : kind.label,
}));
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
  const { input } = useFitness();
  const [prefs, setPrefs] = useState<Preferences>(input.p);
  const update = (patch: Partial<Preferences>) => setPrefs((prev) => ({ ...prev, ...patch }));
  const [placeId, setPlaceId] = useState(profile.activeEnvironmentId);
  const [newPlace, creating] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [goals, setGoals] = useState<GoalId[]>(profile.goals);
  const [kind, setKind] = useState<EnvironmentKind | null>(null);
  const [equipmentIds, setEquipmentIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [demo, setDemo] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const { control, handleSubmit, getValues, setValue } = useForm<ProfileDetailsForm>({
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
      hapticSuccess();
      goBack();
    } catch {
      hapticWarning();
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const saveAll = (details: ProfileDetailsForm) =>
    run(async () => {
      const result = await saveFitness(
        getDb(),
        {
          ...profile,
          ...fromDetailsForm(details, new Date().getFullYear()),
          goals,
          activeEnvironmentId: placeId,
          onboardedAt: profile.onboardedAt ?? Date.now(),
        },
        { ...prefs, dismissed: false },
        kind && (newPlace || environments.data?.length === 0)
          ? { name: kind === 'other' ? 'Mixed' : environmentKindLabel(kind), kind, equipmentIds }
          : undefined,
      );
      useSettingsStore.setState((s) => ({ settings: { ...s.settings, [profileKey]: result.raw } }));
      useProfileStore.setState({ profile: result.profile });
      await queryClient.invalidateQueries({ queryKey: queryKeys.environments });
    });
  const skip = () =>
    run(async () => {
      await useSettingsStore
        .getState()
        .set(profileKey, JSON.stringify({ ...input.p, dismissed: true }));
      await useProfileStore.getState().update({ onboardedAt: Date.now() });
    });

  // Details are validated before leaving the first step and again on the final save.
  const next = handleSubmit((details) =>
    isLastStep ? saveAll(details) : (hapticTick(), setStepIndex(stepIndex + 1)),
  );

  return (
    <Screen
      key={step}
      title={`Profile · ${stepIndex + 1} of ${steps.length}`}
      onBack={() => {
        if (saving) return;
        if (stepIndex > 0) setStepIndex(stepIndex - 1);
        else goBack();
      }}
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
      <Meter fraction={(stepIndex + 1) / steps.length} label="Profile progress" />
      <Reveal key={step}>
        <View style={{ gap: 16 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <LogoMark size={48} reverse />
            <AppText style={{ flex: 1 }} variant="title" accessibilityRole="header">
              {STEP_TITLES[step]}
            </AppText>
          </View>
          <AppText variant="caption" tone="muted">
            Optional · Continue to skip any question.
          </AppText>

          {step === 'details' && (
            <>
              <AppText tone="muted">Everything here is optional and stays on this device.</AppText>
              {__DEV__ && firstTime && environments.data?.length === 0 && (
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
                  <Measurement
                    choices={[18, 25, 30, 40, 50, 60, 70]}
                    min={13}
                    max={100}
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
                    onChange={(next) => {
                      const n = parseDecimal(getValues('height'));
                      if (next === field.value) return;
                      field.onChange(next);
                      if (n !== null)
                        setValue('height', formatNumber(fromCm(toCm(n, field.value), next), 2), {
                          shouldValidate: true,
                        });
                    }}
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
                  <Measurement
                    choices={
                      lengthUnit === 'cm'
                        ? [150, 160, 165, 170, 175, 180, 190]
                        : [58, 60, 64, 66, 68, 70, 72, 74]
                    }
                    min={fromCm(80, lengthUnit)}
                    max={fromCm(250, lengthUnit)}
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
                    onChange={(next) => {
                      const n = parseDecimal(getValues('weight'));
                      if (next === field.value) return;
                      field.onChange(next);
                      if (n !== null)
                        setValue('weight', formatNumber(fromKg(toKg(n, field.value), next), 2), {
                          shouldValidate: true,
                        });
                    }}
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
                  <Measurement
                    choices={
                      weightUnit === 'kg'
                        ? [45, 55, 60, 65, 70, 80, 90, 100, 120]
                        : [100, 120, 140, 160, 180, 200, 220, 260]
                    }
                    step={0.5}
                    min={fromKg(25, weightUnit)}
                    max={fromKg(350, weightUnit)}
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
              <AppText variant="bodyStrong">Biological sex for energy estimates</AppText>
              <Choices
                items={['Female', 'Male'] as const}
                value={prefs.sex}
                pick={(sex) => update({ sex })}
                icon={UserIcon}
              />
              <Tip text="The adult energy equation uses different constants. Leave this blank to see the range and its midpoint. Your data stays on this device." />
              <ChipGroup
                label="Nutrition estimates"
                options={[{ value: 'skip', label: 'Skip nutrition estimates' }]}
                selected={prefs.skipNutrition ? ['skip'] : []}
                onToggle={() => update({ skipNutrition: !prefs.skipNutrition })}
              />
              <AppText tone="muted" variant="caption">
                Skip estimates during pregnancy, breastfeeding, eating disorder recovery or if you
                have medical dietary or fluid restrictions.
              </AppText>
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
              {environments.isPending && <AppText>Loading places…</AppText>}
              {environments.isError && <ErrorState onRetry={() => void environments.refetch()} />}
              {!!environments.data?.length && (
                <>
                  <ChipGroup
                    label="Saved places"
                    options={environments.data.map((x) => ({ value: x.id, label: x.name }))}
                    selected={newPlace || !placeId ? [] : [placeId]}
                    onToggle={(id) => {
                      setPlaceId(id);
                      creating(false);
                    }}
                  />
                  <Button
                    label={newPlace ? 'Use saved place' : 'Add a new place'}
                    onPress={() => creating(!newPlace)}
                  />
                  <AppText tone="muted">Edit saved equipment in Profile → Where you train.</AppText>
                </>
              )}
              {(newPlace || environments.data?.length === 0) && (
                <>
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
            </>
          )}
          {step === 'body' && (
            <>
              <AppText tone="muted">
                Choose a description that feels right, or leave this blank. This does not determine
                your calorie target.
              </AppText>
              <Choices
                figures
                items={builds}
                value={prefs.build}
                pick={(build) => update({ build })}
              />
              <Tip text="These are personal descriptions, not measurements of body composition. Soft and slender describes a smaller frame with less muscle definition." />
            </>
          )}
          {step === 'activity' && (
            <>
              <Choices
                items={activities}
                value={prefs.activity}
                pick={(activity) => update({ activity })}
                icon={CalendarDotsIcon}
              />
              <Tip text="Include work, walking and exercise. Sedentary means mostly sitting. Light activity includes occasional exercise, moderate means frequent movement, very active means hard training most days and extremely active means sustained physical work and training." />
              <AppText variant="heading">Training experience</AppText>
              <Choices
                items={levels}
                icon={BarbellIcon}
                value={prefs.experience}
                pick={(experience) => update({ experience })}
              />
            </>
          )}
          {step === 'frequency' && (
            <>
              <AppText variant="bodyStrong">Days available each week</AppText>
              <ChipGroup
                label="Days per week"
                options={Array.from({ length: 8 }, (_, i) => ({
                  value: String(i),
                  label: String(i),
                }))}
                selected={prefs.days === undefined ? [] : [String(prefs.days)]}
                onToggle={(v) => update({ days: prefs.days === Number(v) ? undefined : Number(v) })}
              />
              <AppText variant="bodyStrong">Time per workout</AppText>
              <ChipGroup
                label="Minutes per workout"
                options={[10, 15, 20, 30, 45, 60, 75, 90, 120].map((n) => ({
                  value: String(n),
                  label: n + ' min',
                }))}
                selected={prefs.minutes ? [String(prefs.minutes)] : []}
                onToggle={(v) =>
                  update({ minutes: prefs.minutes === Number(v) ? undefined : Number(v) })
                }
              />
              <Tip text="Zero days keeps the plan focused on nutrition. Seven available days still includes a recovery day. You can adjust the plan before accepting." />
            </>
          )}
          {step === 'food' && (
            <>
              <Choices
                items={budgets}
                icon={ForkKnifeIcon}
                value={prefs.budget}
                pick={(budget) => update({ budget })}
              />
              <AppText variant="heading">Eating pattern</AppText>
              <ChipGroup
                label="Diet"
                options={diets.map((v) => ({ value: v, label: v }))}
                selected={prefs.diet ? [prefs.diet] : []}
                onToggle={(diet) => update({ diet: prefs.diet === diet ? undefined : diet })}
              />
              {(['allergies', 'avoid', 'favorites'] as const).map((key, i) => (
                <TextField
                  key={key}
                  maxLength={300}
                  label={['Allergies', 'Other restrictions', 'Preferred foods'][i]!}
                  value={prefs[key] ?? ''}
                  placeholder={i === 2 ? 'Rice, mung beans, eggs' : 'Leave blank if none'}
                  onChangeText={(v) => update({ [key]: v })}
                />
              ))}
              <AppText tone="muted" variant="caption">
                Meal ideas pause when allergies or additional restrictions are entered. Always check
                labels and preparation.
              </AppText>
            </>
          )}
        </View>
      </Reveal>
    </Screen>
  );
}
