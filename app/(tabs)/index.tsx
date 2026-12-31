import { queryClient } from '@/lib/query';
import { Disclosure } from '@/components/ui/Disclosure';
import { useRouter } from 'expo-router';
import { FitnessPrompt } from '@/features/fitness/FitnessPrompt';
import { TodayExtras } from '@/components/TodayExtras';
import { useLocalToday } from '@/lib/useLocalToday';
import { useAcceptedPlan } from '@/features/fitness/store';
import { toRoutine } from '@/features/fitness/routine';
import { trainingToday } from '@/features/fitness/today';
import { StyleSheet, View } from 'react-native';

import { Logo, LogoMark } from '@/components/brand/Logo';
import { TrainingScene } from '@/components/brand/TrainingScene';
import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  ListRow,
  PressableScale,
  QueryState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import {
  ArrowRightIcon,
  BarbellIcon,
  MagnifyingGlassIcon,
  TargetIcon,
} from '@/components/ui/icons';
import { useStyles, useTheme } from '@/design/theme';
import { radius, spacing, type Theme } from '@/design/tokens';
import { useActiveEnvironment } from '@/features/environments/hooks';
import { useProfile } from '@/features/profile/profileStore';
import { useRoutines } from '@/features/routines/hooks';
import { useActiveWorkoutStore } from '@/features/workout/activeWorkoutStore';
import { RecentWorkout } from '@/features/workout/components/RecentWorkout';
import { SessionTrend } from '@/features/workout/components/SessionTrend';
import { countCompletedSets } from '@/features/workout/engine';
import { describeWorkoutSummary } from '@/features/workout/format';
import { useWorkoutHistory } from '@/features/workout/hooks';
import { useStartWorkout } from '@/features/workout/useStartWorkout';
import { formatDay } from '@/lib/time';

const shortcuts = [
  { name: 'New routine', icon: BarbellIcon, path: '/routines/new' },
  { name: 'Browse exercises', icon: MagnifyingGlassIcon, path: '/exercises' },
  { name: 'My fitness plan', icon: TargetIcon, path: '/fitness-plan' },
] as const;
const RECENT_LIMIT = 3;

export default function TodayScreen() {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();
  const router = useRouter();
  const profile = useProfile();
  const environment = useActiveEnvironment();
  const activeWorkout = useActiveWorkoutStore((state) => state.workout);
  const saveError = useActiveWorkoutStore((state) => state.saveError);
  const routines = useRoutines();
  const { start, starting } = useStartWorkout();

  const today = useLocalToday();
  const plan = useAcceptedPlan();
  const recent = useWorkoutHistory(6);
  const { suggestion, done, rest } = trainingToday(today, plan, recent.data ?? []);
  const logged = activeWorkout ? countCompletedSets(activeWorkout) : 0;

  const openOrStart = () => {
    if (activeWorkout) router.push('/workout/active');
    else if (done) router.push({ pathname: '/workout/[id]', params: { id: done.id } });
    else if (suggestion) void start(undefined, toRoutine(suggestion, profile.activeEnvironmentId));
    else if (rest) router.push('/fitness-plan?tab=plan');
    else if (routines.data?.length) router.push('/train');
    else void start();
  };

  return (
    <Screen
      insideTabs
      testID="today-screen"
      floating={
        <Disclosure floating label="Quick actions">
          {(close) =>
            shortcuts.map(({ name, icon: Icon, path }) => (
              <PressableScale
                key={path}
                accessibilityLabel={name}
                onPress={() => {
                  close();
                  router.push(path);
                }}
                style={styles.shortcut}
              >
                <View style={styles.shortcutIcon}>
                  <Icon size={20} color={colors.accent} weight="bold" />
                </View>
                <AppText variant="bodyStrong" style={{ flex: 1 }}>
                  {name}
                </AppText>
              </PressableScale>
            ))
          }
        </Disclosure>
      }
      onRefresh={() =>
        Promise.all(
          ['workouts', 'food', 'checkins', 'environments'].map((key) =>
            queryClient.invalidateQueries({ queryKey: [key] }),
          ),
        )
      }
    >
      <View style={styles.topBar}>
        <Logo size={26} />
        <AppText variant="label" tone="muted">
          {formatDay(today)}
        </AppText>
      </View>

      {!!profile.name && (
        <AppText tone="accent" variant="labelStrong">
          Hi, {profile.name}
        </AppText>
      )}
      <AppText variant="display" accessibilityRole="header">
        Today’s plan
      </AppText>

      <View style={styles.hero}>
        <TrainingScene />
        <View style={styles.heroText}>
          <AppText variant="title" tone="onBrand">
            {activeWorkout?.name ??
              (done
                ? 'Workout logged'
                : (suggestion?.title ?? (rest ? 'Recovery day' : 'Ready to train?')))}
          </AppText>
          <AppText variant="label" tone="onBrandMuted">
            {activeWorkout
              ? `In progress · ${logged} ${logged === 1 ? 'set' : 'sets'} logged`
              : done
                ? done.name + ' · ' + done.setCount + ' sets'
                : suggestion
                  ? suggestion.exercises.length +
                    ' exercises · ' +
                    suggestion.exercises.reduce((n, e) => n + e.sets, 0) +
                    ' sets'
                  : rest
                    ? 'Take today at your own pace.'
                    : environment
                      ? `Training at ${environment.name}`
                      : 'Log sets, rest and records.'}
          </AppText>
        </View>
        <Button
          variant="primary"
          label={
            activeWorkout
              ? 'Resume workout'
              : done
                ? 'View workout'
                : suggestion
                  ? 'Start workout'
                  : rest
                    ? 'View weekly plan'
                    : 'Start workout'
          }
          icon={<ArrowRightIcon size={20} weight="bold" color={colors.onHighlight} />}
          loading={starting || (!activeWorkout && (recent.isPending || routines.isPending))}
          onPress={openOrStart}
          testID="today-start"
        />
      </View>

      {saveError && !activeWorkout ? <ErrorState message={saveError} /> : null}
      <TodayExtras date={today} />
      <FitnessPrompt />

      <ListRow
        title="Muscle activity"
        subtitle="Training heatmap · Last 7 days"
        testID="today-muscles"
        onPress={() => router.push('/muscles')}
      />
      <SectionHeader
        title="Recent workouts"
        action={
          <Button label="History" variant="ghost" compact onPress={() => router.push('/history')} />
        }
      />
      <QueryState
        query={recent}
        isEmpty={(workouts) => workouts.length === 0}
        empty={
          <>
            <LogoMark size={52} />
            <EmptyState
              title="No workouts yet"
              message="Your finished workouts will appear here."
            />
          </>
        }
      >
        {(workouts) => (
          <View>
            {workouts.length > 1 && <SessionTrend workouts={workouts} />}
            {workouts
              .slice(0, RECENT_LIMIT)
              .map((workout, index) =>
                index === 0 ? (
                  <RecentWorkout
                    key={workout.id}
                    summary={workout}
                    unit={profile.weightUnit}
                    onPress={() => router.push(`/workout/${workout.id}`)}
                  />
                ) : (
                  <ListRow
                    key={workout.id}
                    title={workout.name}
                    subtitle={describeWorkoutSummary(workout)}
                    onPress={() => router.push(`/workout/${workout.id}`)}
                  />
                ),
              )}
          </View>
        )}
      </QueryState>
    </Screen>
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    shortcut: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.sm,
      minHeight: 56,
      borderRadius: radius.lg,
    },
    shortcutIcon: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
      backgroundColor: colors.surfaceMuted,
    },
    topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    hero: {
      overflow: 'hidden',
      padding: spacing.lg,
      gap: spacing.xl,
      borderRadius: radius.xl,
      backgroundColor: colors.brand,
    },
    // Text keeps to the left so it never sits on top of Dillo.
    heroText: { width: '56%', minHeight: 128, gap: spacing.xs },
  });
