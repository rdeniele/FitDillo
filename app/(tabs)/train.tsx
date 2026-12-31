import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  ListRow,
  PressableScale,
  IconButton,
  QueryState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import {
  PlusIcon,
  MagnifyingGlassIcon,
  ClockCounterClockwiseIcon,
  CalendarDotsIcon,
  MapPinIcon,
  PlayIcon,
  PencilSimpleIcon,
} from '@/components/ui/icons';
import { useStyles, useTheme } from '@/design/theme';
import { radius, spacing, type Theme } from '@/design/tokens';
import { useActiveEnvironment } from '@/features/environments/hooks';
import { useRoutines } from '@/features/routines/hooks';
import { useActiveWorkoutStore } from '@/features/workout/activeWorkoutStore';
import { useStartWorkout } from '@/features/workout/useStartWorkout';

export default function TrainScreen() {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();
  const router = useRouter();
  const routines = useRoutines();
  const environment = useActiveEnvironment();
  const activeWorkout = useActiveWorkoutStore((state) => state.workout);
  const saveError = useActiveWorkoutStore((state) => state.saveError);
  const { start, starting } = useStartWorkout();

  return (
    <Screen insideTabs testID="train-screen">
      <View style={styles.heading}>
        <AppText variant="display" accessibilityRole="header" style={{ flex: 1 }}>
          Workout
        </AppText>
        <IconButton
          icon={CalendarDotsIcon}
          label="Workout calendar"
          onPress={() => router.push('/calendar')}
          testID="train-calendar"
        />
        <IconButton
          icon={ClockCounterClockwiseIcon}
          label="Workout history"
          onPress={() => router.push('/history')}
          testID="train-history"
        />
      </View>
      <Button
        variant="primary"
        icon={
          activeWorkout ? (
            <PlayIcon color={colors.onHighlight} size={20} />
          ) : (
            <PlusIcon color={colors.onHighlight} size={20} />
          )
        }
        label={activeWorkout ? 'Resume workout' : 'Start empty workout'}
        loading={starting}
        onPress={() => void start()}
        testID="train-start"
      />
      {saveError && !activeWorkout ? <ErrorState message={saveError} /> : null}

      <SectionHeader
        title="Routines"
        action={
          <AppText variant="label" tone="muted">
            {routines.data?.length ?? ''}
          </AppText>
        }
      />
      <View style={styles.actions}>
        <Button
          label="New routine"
          compact
          style={styles.action}
          icon={<PlusIcon size={18} color={colors.accent} />}
          onPress={() => router.push('/routines/new')}
          testID="routine-new"
        />
        <Button
          label="Exercises"
          compact
          style={styles.action}
          icon={<MagnifyingGlassIcon size={18} color={colors.accent} />}
          onPress={() => router.push('/exercises')}
          testID="train-exercises"
        />
      </View>
      <QueryState
        query={routines}
        isEmpty={(list) => list.length === 0}
        empty={
          <EmptyState
            title="No routines yet"
            message="Save a set of exercises to start the same workout in one tap."
          />
        }
      >
        {(list) => (
          <View style={{ gap: spacing.md }}>
            {list.map((routine) => (
              <View key={routine.id} style={styles.routine}>
                <PressableScale
                  onPress={() => router.push(`/routines/${routine.id}`)}
                  accessibilityLabel={`Edit ${routine.name}, ${routine.exerciseNames.length} exercises, ${routine.setCount} sets`}
                  testID={`routine-${routine.name}`}
                  style={{ gap: spacing.sm }}
                >
                  <View style={styles.heading}>
                    <AppText variant="heading" style={{ flex: 1 }}>
                      {routine.name}
                    </AppText>
                    <PencilSimpleIcon size={19} color={colors.textMuted} />
                  </View>
                  <AppText variant="label" tone="muted" numberOfLines={2}>
                    {routine.exerciseNames.join(' · ')}
                  </AppText>
                </PressableScale>
                {!activeWorkout && (
                  <Button
                    label="Start routine"
                    accessibilityLabel={`Start ${routine.name}`}
                    disabled={starting}
                    icon={<PlayIcon weight="fill" size={16} color={colors.accent} />}
                    style={styles.start}
                    onPress={() => void start(routine.id)}
                    testID={`routine-start-${routine.name}`}
                  />
                )}
              </View>
            ))}
          </View>
        )}
      </QueryState>
      <ListRow
        title="Where you train"
        leading={<MapPinIcon size={22} color={colors.accent} />}
        subtitle={environment?.name ?? 'All equipment'}
        onPress={() => router.push('/environments')}
        testID="train-environments"
      />
    </Screen>
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    action: { flexGrow: 1, flexBasis: 136 },
    routine: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    start: {
      backgroundColor: colors.surfaceMuted,
      borderColor: 'transparent',
      paddingVertical: spacing.sm,
    },
  });
