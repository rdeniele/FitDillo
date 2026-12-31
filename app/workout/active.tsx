import { useRouter } from 'expo-router';
import { supportsPose } from '@/features/guidance/pose';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Meter } from '@/components/ui/Feedback';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  Screen,
  TextField,
} from '@/components/ui';
import { PauseIcon, PlayIcon, PlusIcon } from '@/components/ui/icons';
import { useStyles, useTheme } from '@/design/theme';
import { spacing, type Theme } from '@/design/tokens';
import { ExercisePickerModal } from '@/features/exercises/components/ExercisePickerModal';
import { MusclePreview, SessionMuscles } from '@/features/exercises/components/WorkoutMuscles';
import { useProfile } from '@/features/profile/profileStore';
import { useDefaultRestSeconds } from '@/features/settings/settingsStore';
import { useActiveWorkoutStore } from '@/features/workout/activeWorkoutStore';
import { ExerciseCard } from '@/features/workout/components/ExerciseCard';
import { RestTimerBar } from '@/features/workout/components/RestTimerBar';
import { RestAlerts } from '@/features/workout/components/RestAlerts';
import {
  countCompletedSets,
  elapsedMs,
  previousOffset,
  workoutVolumeKg,
} from '@/features/workout/engine';
import { formatWeight } from '@/lib/units';
import { useNow } from '@/features/workout/hooks';
import type { Workout } from '@/features/workout/types';
import { hapticSuccess, hapticWarning } from '@/lib/haptics';
import { useGoBack } from '@/lib/navigation';
import { formatClock } from '@/lib/time';

/** The running clock. Isolated so each tick re-renders this text and nothing else. */
function WorkoutClock({ workout }: { workout: Workout }) {
  const paused = workout.pausedAt !== null;
  const now = useNow(!paused);
  return (
    <AppText
      variant="heading"
      tone="accent"
      tabular
      accessibilityLabel={`Workout time ${formatClock(elapsedMs(workout, now))}${paused ? ', paused' : ''}`}
      testID="workout-clock"
    >
      {formatClock(elapsedMs(workout, now))}
    </AppText>
  );
}

export default function ActiveWorkoutScreen() {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();
  const router = useRouter();
  const goBack = useGoBack();
  const profile = useProfile();
  const defaultRestSeconds = useDefaultRestSeconds();
  const workout = useActiveWorkoutStore((state) => state.workout);
  const previous = useActiveWorkoutStore((state) => state.previous);
  const saveError = useActiveWorkoutStore((state) => state.saveError);
  const resting = useActiveWorkoutStore((state) => state.workout?.restEndsAt != null);

  // `null` adds a new exercise; an id replaces that exercise.
  const [picker, setPicker] = useState<{ replaceId: string | null } | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const saving = useRef(false);
  const [nothingLogged, setNothingLogged] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const toggleMap = useCallback(() => setShowMap((current) => !current), []);

  const units = useMemo(
    () => ({ weight: profile.weightUnit, distance: profile.distanceUnit }),
    [profile.weightUnit, profile.distanceUnit],
  );
  const onReplace = useCallback((replaceId: string) => setPicker({ replaceId }), []);
  const estimate = useCallback(
    (id: string) => router.push({ pathname: '/guidance', params: { id } }),
    [router],
  );

  if (!workout) {
    return (
      <Screen title="Workout" onBack={goBack} testID="workout-screen">
        <EmptyState
          title="No workout in progress"
          message="Start one from the Workout tab."
          action={<Button label="Go to Workout" onPress={() => router.replace('/train')} compact />}
        />
      </Screen>
    );
  }

  const store = useActiveWorkoutStore.getState();
  const paused = workout.pausedAt !== null;
  const completedCount = countCompletedSets(workout);
  const unfinishedCount =
    workout.exercises.reduce((total, exercise) => total + exercise.sets.length, 0) - completedCount;

  const finish = async () => {
    if (saving.current) return;
    saving.current = true;
    setConfirmFinish(false);
    setFinishing(true);
    const result = await store.finish();
    saving.current = false;
    setFinishing(false);
    if (result.status === 'saved') {
      hapticSuccess();
      router.replace({
        pathname: '/workout/[id]',
        params: { id: result.workoutId, finished: '1' },
      });
    } else if (result.status === 'empty') {
      setNothingLogged(true);
      hapticWarning();
    } else hapticWarning();
  };

  const requestFinish = (held = false) => {
    setNothingLogged(false);
    if (completedCount === 0) {
      setNothingLogged(true);
      hapticWarning();
    } else if (!held || unfinishedCount > 0) setConfirmFinish(true);
    else void finish();
  };

  return (
    <Screen
      title={workout.name}
      onBack={goBack}
      testID="workout-screen"
      headerRight={
        <Button
          variant="primary"
          label="Finish"
          compact
          loading={finishing}
          onPress={() => requestFinish()}
          onHold={() => requestFinish(true)}
          accessibilityHint="Tap to review or hold to finish when every set is complete"
          testID="workout-finish"
        />
      }
      footer={resting ? <RestTimerBar /> : undefined}
    >
      <View style={styles.clockRow}>
        <View style={styles.clock}>
          <AppText variant="caption" tone="muted">
            {paused ? 'Paused' : 'Duration'}
          </AppText>
          <WorkoutClock workout={workout} />
        </View>
        <View style={styles.clock}>
          <AppText variant="caption" tone="muted">
            Volume
          </AppText>
          <AppText variant="heading" tabular testID="workout-volume">
            {formatWeight(workoutVolumeKg(workout), units.weight)}
          </AppText>
        </View>
        <View>
          <AppText variant="caption" tone="muted">
            Sets
          </AppText>
          <AppText variant="heading" tabular testID="workout-set-count">
            {completedCount}
          </AppText>
        </View>
        {workout.exercises.length > 0 && (
          <MusclePreview items={workout.exercises} expanded={showMap} onToggle={toggleMap} />
        )}
        <IconButton
          icon={paused ? PlayIcon : PauseIcon}
          weight="fill"
          tone="accent"
          label={paused ? 'Resume workout clock' : 'Pause workout clock'}
          onPress={paused ? store.resume : store.pause}
          testID="workout-pause"
        />
      </View>

      {completedCount + unfinishedCount > 0 && (
        <Meter
          label="Completed sets"
          fraction={completedCount / (completedCount + unfinishedCount)}
        />
      )}
      {showMap && workout.exercises.length > 0 && <SessionMuscles items={workout.exercises} />}
      <RestAlerts />
      {saveError && <ErrorState message={saveError} onRetry={() => void store.retrySave()} />}
      {nothingLogged && (
        <ErrorState message="Mark at least one set as done to finish, or discard the workout below." />
      )}

      {workout.exercises.length === 0 && (
        <EmptyState
          title="Add your first exercise"
          message="Sets are saved as you log them, so nothing is lost if the app closes."
        />
      )}

      {workout.exercises.map((exercise, position) => (
        <ExerciseCard
          key={exercise.id + ':' + exercise.exerciseId}
          exercise={exercise}
          previous={previous[exercise.exerciseId]}
          previousStart={previousOffset(workout, exercise)}
          units={units}
          defaultRestSeconds={defaultRestSeconds}
          isFirst={position === 0}
          isLast={position === workout.exercises.length - 1}
          onReplace={onReplace}
          onEstimate={supportsPose ? estimate : undefined}
        />
      ))}

      <Button
        label="Add exercise"
        icon={<PlusIcon size={20} color={colors.accent} />}
        onPress={() => setPicker({ replaceId: null })}
        testID="workout-add-exercise"
      />

      <TextField
        label="Workout notes (optional)"
        value={workout.notes}
        onChangeText={store.setNotes}
        multiline
        maxLength={1000}
        testID="workout-notes"
      />

      <Button
        variant="danger"
        label="Discard workout"
        disabled={finishing}
        onPress={() => setConfirmDiscard(true)}
        testID="workout-discard"
      />

      <ExercisePickerModal
        visible={picker !== null}
        title={picker?.replaceId ? 'Replace exercise' : 'Add exercise'}
        onClose={() => setPicker(null)}
        onPick={(exercise) =>
          picker?.replaceId
            ? store.replaceExercise(picker.replaceId, exercise)
            : store.addExercise(exercise)
        }
      />

      <ConfirmDialog
        visible={confirmFinish}
        title="Finish workout?"
        message={
          unfinishedCount
            ? `${unfinishedCount} ${unfinishedCount === 1 ? 'set is' : 'sets are'} not marked done and will not be saved.`
            : `All ${completedCount} ${completedCount === 1 ? 'set is' : 'sets are'} complete. You can also hold Finish to save directly.`
        }
        confirmLabel="Finish"
        onCancel={() => setConfirmFinish(false)}
        onConfirm={() => void finish()}
      />
      <ConfirmDialog
        visible={confirmDiscard}
        title="Discard this workout?"
        message="Everything logged in it will be deleted. This cannot be undone."
        confirmLabel="Discard"
        destructive
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          void store.discard().then(goBack, () => undefined);
        }}
      />
    </Screen>
  );
}

const createStyles = (_theme: Theme) =>
  StyleSheet.create({
    clockRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
    clock: { flexGrow: 1, gap: spacing.xs },
  });
