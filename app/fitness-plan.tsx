import { DaySlider } from '@/components/ui/DaySlider';
import { NumberWheel } from '@/components/ui/NumberWheel';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AppText,
  Button,
  ChipGroup,
  ErrorState,
  ListRow,
  Screen,
  SectionHeader,
  SegmentedControl,
} from '@/components/ui';
import { Reveal, SuccessNote } from '@/components/ui/Feedback';
import { BarbellIcon, CheckIcon, ClockCounterClockwiseIcon } from '@/components/ui/icons';
import { LogoMark } from '@/components/brand/Logo';
import { useTheme } from '@/design/theme';
import { useGoBack } from '@/lib/navigation';
import { useFitness } from '@/features/fitness/store';
import { defaults, planKey, type Config } from '@/features/fitness/model';
import { makePlan, weekdays, adjustment, type Plan } from '@/features/fitness/plan';
import { toRoutine } from '@/features/fitness/routine';
import { useCheckins } from '@/features/checkins/hooks';
import { useWorkoutHistory } from '@/features/workout/hooks';
import { useSaveRoutine } from '@/features/routines/hooks';
import { useSettingsStore, useVisibleTabs } from '@/features/settings/settingsStore';
import { SETTING_KEYS } from '@/features/settings/settingsRepo';
import { useEnvironments } from '@/features/environments/hooks';
import { ExerciseBadge } from '@/features/exercises/components/ExerciseGuide';
import { hapticSuccess, hapticTick, hapticWarning } from '@/lib/haptics';

import { TodayExtras } from '@/components/TodayExtras';
import { PlanSuggestions } from '@/components/insights/TrainingReport';
import { ProgressGraphs } from '@/components/insights/ProgressGraphs';
import { goalLabel } from '@/features/profile/types';
import { useLocalToday } from '@/lib/useLocalToday';
import { trainingToday } from '@/features/fitness/today';
import { useActiveWorkoutStore } from '@/features/workout/activeWorkoutStore';
import { useStartWorkout } from '@/features/workout/useStartWorkout';

const tabs = [
  { value: 'overview', label: 'Overview' },
  { value: 'plan', label: 'My Plan' },
  { value: 'progress', label: 'Progress' },
] as const;
type Tab = (typeof tabs)[number]['value'];

function Progress({ adjust }: { adjust: () => void }) {
  const history = useWorkoutHistory(6);
  const weights = useCheckins().query;

  const [now] = useState(() => Date.now());
  const suggestion = adjustment(history.data ?? [], weights.data ?? [], now);
  return (
    <>
      {suggestion && (
        <View style={{ gap: 8 }}>
          <AppText tone="accent">{suggestion}</AppText>
          <Button label="Adjust my plan" onPress={adjust} />
        </View>
      )}
      <ProgressGraphs />
    </>
  );
}

function Overview({
  fitness,
  go,
}: {
  fitness: ReturnType<typeof useFitness>;
  go: (tab: Tab) => void;
}) {
  const { accepted, input, stale } = fitness;
  const today = useLocalToday();
  const history = useWorkoutHistory(6);
  const router = useRouter();
  const { colors } = useTheme();
  const active = useActiveWorkoutStore((s) => s.workout?.name);
  const error = useActiveWorkoutStore((s) => s.saveError);
  const { start, starting } = useStartWorkout();
  const { done, suggestion, rest } = trainingToday(today, accepted, history.data ?? []);
  const title =
    active ??
    done?.name ??
    suggestion?.title ??
    (rest ? 'Recovery day' : stale ? 'Review your updated plan' : 'Choose your training plan');
  const action = active
    ? 'Resume workout'
    : done
      ? 'View workout'
      : suggestion
        ? 'Start workout'
        : rest
          ? 'View weekly plan'
          : 'Review my plan';
  function open() {
    if (active) router.push('/workout/active');
    else if (done) router.push({ pathname: '/workout/[id]', params: { id: done.id } });
    else if (suggestion)
      void start(undefined, toRoutine(suggestion, input.profile.activeEnvironmentId));
    else go('plan');
  }
  return (
    <>
      <View style={{ backgroundColor: colors.brand, padding: 16, borderRadius: 24, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <LogoMark size={56} reverse />
          <View style={{ flex: 1, gap: 4 }}>
            <AppText tone="onBrandMuted" variant="labelStrong">
              {active ? 'In progress' : done ? 'Completed today' : 'Today'}
            </AppText>
            <AppText tone="onBrand" variant="title">
              {title}
            </AppText>
            {suggestion && !active && (
              <AppText tone="onBrandMuted">
                {suggestion.exercises.length} exercises · {fitness.current?.config.minutes} min
                available
              </AppText>
            )}
          </View>
        </View>
        <Button
          label={action}
          variant="primary"
          loading={starting || (!active && history.isPending)}
          onPress={open}
        />
      </View>
      {error && !active && <ErrorState message={error} onRetry={open} />}
      {history.isError && (
        <ErrorState message="Could not read workouts." onRetry={() => void history.refetch()} />
      )}
      <ListRow
        title="My goals"
        subtitle={
          input.profile.goals.map(goalLabel).join(' · ') || 'Choose goals in your fitness profile'
        }
        onPress={() => router.push('/onboarding')}
      />
      <TodayExtras date={today} onProgress={() => go('progress')} />
    </>
  );
}

export default function PlanScreen() {
  const fitness = useFitness();
  const places = useEnvironments();
  if (!places.isSuccess)
    return <PlaceState retry={() => void places.refetch()} error={places.isError} />;
  return <Planner key={fitness.key} fitness={fitness} />;
}
function PlaceState({ retry, error }: { retry: () => void; error: boolean }) {
  const back = useGoBack();
  return (
    <Screen title="Fitness plan" onBack={back}>
      {error ? <ErrorState onRetry={retry} /> : <AppText>Loading your training setup…</AppText>}
    </Screen>
  );
}
function Planner({ fitness }: { fitness: ReturnType<typeof useFitness> }) {
  const { input, key, current, stale } = fitness;
  const { tab: requested } = useLocalSearchParams<{ tab?: string }>();
  const tab: Tab = requested === 'plan' || requested === 'progress' ? requested : 'overview';
  function go(next: Tab) {
    if (next !== tab) {
      hapticTick();
      router.setParams({ tab: next });
    }
  }
  const { colors } = useTheme();
  const router = useRouter();
  const back = useGoBack();
  const save = useSaveRoutine();
  const [routineIds, remember] = useState<Record<string, string>>({});
  const [config, set] = useState(current?.config ?? defaults(input.p));
  const [custom, edit] = useState(false);
  const [saving, busy] = useState(false);
  const [error, fail] = useState(false);
  const [day, select] = useState<number>();
  const today = useLocalToday();
  const nutritionTab = useVisibleTabs().split(',').includes('food');
  const plan = useMemo(() => makePlan(input, config), [input, config]);

  const accepted =
    current?.status === 'accepted' && JSON.stringify(current.config) === JSON.stringify(config);
  const session =
    plan.sessions.find((s) => s.day === (day ?? (today.getDay() + 6) % 7) && s.exercises.length) ??
    plan.sessions[0];
  const sessionKey = JSON.stringify([session?.day, config]);
  function update(patch: Partial<Config>) {
    set({ ...config, ...patch });
    hapticTick();
  }
  async function decide(status: 'accepted' | 'dismissed') {
    if (saving) return;
    busy(true);
    fail(false);
    try {
      await useSettingsStore
        .getState()
        .set(planKey, JSON.stringify({ status, signature: key, config }));
      if (status === 'accepted') {
        hapticSuccess();
        edit(false);
      } else {
        hapticTick();
        back();
      }
    } catch {
      fail(true);
      hapticWarning();
    } finally {
      busy(false);
    }
  }
  const n = plan.nutrition;
  return (
    <Screen
      key={tab}
      testID={'fitness-' + tab}
      title="My fitness plan"
      toolbar={
        <SegmentedControl label="Fitness plan sections" value={tab} options={tabs} onChange={go} />
      }
      onBack={back}
      footer={
        tab !== 'plan' ? undefined : error ? (
          <ErrorState message="Could not save changes. Try again." onRetry={() => fail(false)} />
        ) : !accepted ? (
          <Button
            label="Accept plan"
            loading={saving}
            variant="primary"
            onPress={() => void decide('accepted')}
            icon={<CheckIcon color={colors.onHighlight} size={20} />}
          />
        ) : undefined
      }
    >
      {tab === 'overview' ? (
        <Overview fitness={fitness} go={go} />
      ) : tab === 'progress' ? (
        <Progress
          adjust={() => {
            edit(true);
            go('plan');
          }}
        />
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <LogoMark size={58} reverse />
            <View style={{ flex: 1 }}>
              {accepted ? (
                <SuccessNote label="Plan accepted" />
              ) : (
                <AppText variant="heading">
                  {stale ? 'Review your new plan' : 'Your starting point'}
                </AppText>
              )}
              <AppText tone="muted">
                {input.place?.name ?? 'Bodyweight'} · {config.minutes} min available ·{' '}
                {config.effort}
              </AppText>
            </View>
          </View>
          {stale && (
            <AppText>
              Your profile or equipment changed. Review before applying new targets.
            </AppText>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button
              compact
              label={custom ? 'Close options' : 'Customize'}
              onPress={() => edit(!custom)}
            />
            <Button
              compact
              label="Regenerate"
              icon={<ClockCounterClockwiseIcon size={18} color={colors.accent} />}
              onPress={() => update({ variant: (config.variant + 1) % 10000 })}
            />
          </View>
          {custom && (
            <Reveal>
              <View style={{ gap: 12 }}>
                <AppText variant="bodyStrong">Days available</AppText>
                <DaySlider value={config.days} change={(days) => update({ days })} />
                <AppText variant="bodyStrong">Minutes per session</AppText>
                <NumberWheel
                  label="minutes per session"
                  values={Array.from(
                    new Set([config.minutes, ...Array.from({ length: 23 }, (_, i) => 10 + 5 * i)]),
                  ).sort((a, b) => a - b)}
                  value={config.minutes}
                  onChange={(minutes) => update({ minutes })}
                />
                <SegmentedControl
                  label="Training effort"
                  value={config.effort}
                  options={[
                    { value: 'Easy', label: 'Easy' },
                    { value: 'Standard', label: 'Standard' },
                  ]}
                  onChange={(effort) => update({ effort })}
                />
                <SegmentedControl
                  label="Energy target"
                  value={config.energy}
                  options={[
                    { value: 'Maintain', label: 'Maintain' },
                    { value: 'Follow goals', label: 'Follow goals' },
                  ]}
                  onChange={(energy) => update({ energy })}
                />
                <Button label="Reset to profile" onPress={() => set(defaults(input.p))} />
              </View>
            </Reveal>
          )}
          <SectionHeader title="Weekly rhythm" />
          <ChipGroup
            label="Training days"
            options={plan.sessions
              .filter((s) => s.exercises.length)
              .map((s) => ({ value: String(s.day), label: weekdays[s.day]! }))}
            selected={session ? [String(session.day)] : []}
            onToggle={(v) => {
              select(Number(v));
              hapticTick();
            }}
          />
          {session && session.exercises.length > 0 && (
            <Session
              key={session.day + '-' + JSON.stringify(config)}
              session={session}
              savedId={routineIds[sessionKey]}
              save={save}
              onSaved={(id) => remember((old) => ({ ...old, [sessionKey]: id }))}
              accepted={accepted}
              place={input.place?.id ?? null}
            />
          )}
          <AppText tone="muted">
            Rest ·{' '}
            {weekdays
              .filter((_, i) => !plan.sessions.some((s) => s.day === i && s.exercises.length))
              .join(', ')}
          </AppText>
          {config.days > 0 && (
            <>
              <AppText>{plan.progression}</AppText>
              <AppText tone="muted">
                Warm up first. Take longer rests if needed and skip painful movements. Review
                consistency in two weeks and compare performance after four to six weeks. Results
                vary.
              </AppText>
            </>
          )}
          <PlanSuggestions />
          <SectionHeader title="Daily estimates" />
          {n ? (
            <View
              style={{
                gap: 8,
                padding: 16,
                borderRadius: 16,
                backgroundColor: colors.surfaceMuted,
              }}
            >
              <AppText variant="title">{n.kcal} kcal</AppText>
              <AppText>
                Protein {n.protein} g · Carbs {n.carbs} g · Fat {n.fat} g
              </AppText>
              <AppText>Water {n.waterMl} ml · spread across the day</AppText>
              <AppText tone="muted">
                Resting energy (BMR) {n.range ? n.range.join('–') : n.bmr} kcal · TDEE {n.tdee} kcal
              </AppText>
              <AppText tone="muted" variant="caption">
                Mifflin–St Jeor estimate with an activity multiplier.{' '}
                {n.range ? 'Uses the midpoint of both equations. ' : ''}Manual tracker targets take
                priority. Adjust fluids for weather, activity and clinical advice.
              </AppText>
            </View>
          ) : (
            <AppText tone="muted">
              {input.p.skipNutrition
                ? 'Nutrition estimates are turned off.'
                : !input.profile.birthYear ||
                    !input.profile.weightKg ||
                    !input.profile.heightCm ||
                    !input.p.activity
                  ? 'Add age, weight, height and activity for an adult estimate.'
                  : 'Automated nutrition targets are unavailable for these measurements or age. Ask a qualified dietitian for individual guidance.'}
            </AppText>
          )}
          <SectionHeader title="Meal ideas" />
          {plan.meals.length ? (
            <>
              <AppText tone="muted">
                {input.p.budget ?? 'Low'} budget · Philippine staples. Local prices vary. Verify
                ingredients, labels and preparation.
              </AppText>
              {plan.meals.map((m) => (
                <AppText key={m}>• {m}</AppText>
              ))}
            </>
          ) : (
            <AppText>
              Meal suggestions are paused for your allergies or restrictions. Use foods you know are
              suitable.
            </AppText>
          )}
          {!nutritionTab && (
            <Button
              label="Enable Nutrition Tracker"
              onPress={() =>
                void useSettingsStore
                  .getState()
                  .set(SETTING_KEYS.module('nutrition'), 'on')
                  .catch(() => fail(true))
              }
            />
          )}
          <ListRow title="Edit fitness profile" onPress={() => router.push('/onboarding')} />
          <Button
            label={current?.status === 'accepted' ? 'Remove accepted plan' : 'Decline plan'}
            variant="ghost"
            disabled={saving}
            onPress={() => void decide('dismissed')}
          />
          <AppText variant="caption" tone="muted">
            Accepting applies these defaults and unlocks saving routines. Removing a plan keeps your
            logs and saved routines.
          </AppText>
        </>
      )}
    </Screen>
  );
}
function Session({
  save,
  savedId,
  onSaved,
  session,
  accepted,
  place,
}: {
  session: Plan['sessions'][number];
  save: ReturnType<typeof useSaveRoutine>;
  savedId?: string;
  onSaved: (id: string) => void;
  accepted: boolean;
  place: string | null;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Reveal>
      <View style={{ gap: 12 }}>
        <AppText variant="heading">
          {weekdays[session.day]} · {session.title}
        </AppText>
        {session.exercises.map((e) => (
          <View key={e.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <ExerciseBadge id={e.id} name={e.name} />
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">{e.name}</AppText>
              <AppText tone="muted">
                {e.sets} × {e.target}
                {e.sets > 1 ? ' · Rest ' + e.rest + ' s' : ''}
              </AppText>
            </View>
          </View>
        ))}
        {save.isError && <ErrorState message="Could not save this routine." />}
        {accepted &&
          (savedId ? (
            <Button
              label="Edit saved routine"
              onPress={() => router.push({ pathname: '/routines/[id]', params: { id: savedId } })}
            />
          ) : (
            <Button
              label="Save as routine"
              icon={<BarbellIcon size={20} color={colors.accent} />}
              loading={save.isPending}
              onPress={() =>
                save.mutate(toRoutine(session, place), {
                  onSuccess: (_, routine) => {
                    onSaved(routine.id);
                    hapticSuccess();
                  },
                })
              }
            />
          ))}
      </View>
    </Reveal>
  );
}
