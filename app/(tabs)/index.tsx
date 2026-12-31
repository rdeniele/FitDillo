import { useRouter } from 'expo-router';
import { useLocalToday } from '@/features/workout/calendarHooks';
import { dayActivity } from '@/features/workout/calendar';
import { StyleSheet, View } from 'react-native';

import { Logo } from '@/components/brand/Logo';
import { TrainingScene } from '@/components/brand/TrainingScene';
import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  ListRow,
  IconButton,
  PressableScale,
  QueryState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { ArrowRightIcon, CheckIcon, CalendarDotsIcon } from '@/components/ui/icons';
import { useStyles, useTheme } from '@/design/theme';
import { radius, spacing, type Theme } from '@/design/tokens';
import { useActiveEnvironment } from '@/features/environments/hooks';
import { useProfile } from '@/features/profile/profileStore';
import { useRoutines } from '@/features/routines/hooks';
import { useActiveWorkoutStore } from '@/features/workout/activeWorkoutStore';
import { RecentWorkout } from '@/features/workout/components/RecentWorkout';
import { countCompletedSets } from '@/features/workout/engine';
import { describeWorkoutSummary } from '@/features/workout/format';
import { useWeekActivity, useWorkoutHistory } from '@/features/workout/hooks';
import { useStartWorkout } from '@/features/workout/useStartWorkout';
import { dayKey, formatDay } from '@/lib/time';

const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;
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
  const week = useWeekActivity(today);
  const calendar = week.query;
  const planned = calendar.data ? dayActivity(calendar.data, today).pending : [];
  const single = planned.length === 1 ? planned[0] : undefined;
  const multiple = planned.length > 1;

  const recent = useWorkoutHistory(RECENT_LIMIT);
  const trainedDays = new Set(week.endTimes.map((time) => dayKey(time)));
  const todayKey = dayKey(today);
  const logged = activeWorkout ? countCompletedSets(activeWorkout) : 0;

  const openOrStart = () => {
    if (activeWorkout) router.push('/workout/active');
    else if (single) void start(single.routineId);
    else if (multiple) router.push('/calendar');
    else if (routines.data?.length) router.push('/train');
    else void start();
  };

  return (
    <Screen insideTabs testID="today-screen">
      <View style={styles.topBar}>
        <Logo size={26} />
        <AppText variant="label" tone="muted">
          {formatDay(today)}
        </AppText>
      </View>

      <AppText variant="display" accessibilityRole="header">
        {profile.name ? `Hi, ${profile.name}` : 'Today'}
      </AppText>

      <View style={styles.hero}>
        <View style={StyleSheet.absoluteFill} aria-hidden>
          <TrainingScene />
        </View>
        <View style={styles.heroText}>
          <AppText variant="title" tone="onBrand">
            {activeWorkout?.name ??
              single?.name ??
              (multiple ? 'Planned today' : 'Ready to train?')}
          </AppText>
          <AppText variant="label" tone="onBrandMuted">
            {activeWorkout
              ? `In progress · ${logged} ${logged === 1 ? 'set' : 'sets'} logged`
              : multiple
                ? planned.length + ' routines'
                : single
                  ? 'Planned today'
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
              : multiple
                ? 'Choose routine'
                : single
                  ? 'Start routine'
                  : 'Start workout'
          }
          icon={<ArrowRightIcon size={20} weight="bold" color={colors.onHighlight} />}
          loading={starting || (!activeWorkout && (calendar.isPending || routines.isPending))}
          onPress={openOrStart}
          testID="today-start"
        />
      </View>

      {saveError && !activeWorkout ? <ErrorState message={saveError} /> : null}

      <SectionHeader
        title="This week"
        action={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <AppText variant="label" tone="muted">
              {trainedDays.size} {trainedDays.size === 1 ? 'day' : 'days'} trained
            </AppText>
            <IconButton
              icon={CalendarDotsIcon}
              label="Workout calendar"
              tone="accent"
              testID="today-calendar"
              onPress={() => router.push('/calendar')}
            />
          </View>
        }
      />
      {calendar.isError && (
        <ErrorState
          message="Could not load this week's workouts."
          onRetry={() => void calendar.refetch()}
        />
      )}
      <View style={styles.week}>
        {week.days.map((day) => {
          const trained = trainedDays.has(dayKey(day));
          const isToday = dayKey(day) === todayKey;
          const scheduled = calendar.data && dayActivity(calendar.data, day).pending.length > 0;
          return (
            <PressableScale
              key={day.getTime()}
              style={styles.day}
              onPress={() => router.push({ pathname: '/calendar', params: { day: dayKey(day) } })}
              accessibilityLabel={`${formatDay(day)}${isToday ? ', today' : ''}${trained ? ', trained' : ''}${scheduled ? ', planned' : ''}`}
            >
              <AppText variant="caption" tone="muted">
                {WEEKDAY_INITIALS[day.getDay()]}
              </AppText>
              <View
                style={[
                  styles.dayDot,
                  isToday && styles.dayDotToday,
                  trained && styles.dayDotTrained,
                ]}
              >
                {trained ? (
                  <CheckIcon size={18} weight="bold" color={colors.onAccent} />
                ) : (
                  <AppText variant="labelStrong" tone={isToday ? 'onHighlight' : 'default'} tabular>
                    {day.getDate()}
                  </AppText>
                )}
              </View>
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: scheduled ? colors.accent : 'transparent',
                }}
              />
            </PressableScale>
          );
        })}
      </View>

      {calendar.data?.plans.length ? (
        <AppText variant="caption" tone="muted">
          Dots mark planned routines.
        </AppText>
      ) : null}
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
          <EmptyState title="No workouts yet" message="Your finished workouts will appear here." />
        }
      >
        {(workouts) => (
          <View>
            {workouts.map((workout, index) =>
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

      {profile.onboardedAt === null && (
        <ListRow
          title="Set up your profile"
          subtitle="Optional. Units, goals and where you train."
          onPress={() => router.push('/onboarding')}
          testID="today-setup"
        />
      )}
    </Screen>
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    hero: {
      overflow: 'hidden',
      padding: spacing.lg,
      gap: spacing.xl,
      borderRadius: radius.lg,
      backgroundColor: colors.brand,
    },
    // Text keeps to the left so it never sits on top of the barbell.
    heroText: { width: '56%', minHeight: 128, gap: spacing.xs },
    week: { flexDirection: 'row' },
    day: { flex: 1, alignItems: 'center', gap: spacing.sm },
    dayDot: {
      width: 36,
      height: 36,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceMuted,
    },
    dayDotToday: { backgroundColor: colors.highlight },
    dayDotTrained: { backgroundColor: colors.accent },
  });
