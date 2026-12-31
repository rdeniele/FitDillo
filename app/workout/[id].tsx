import { ShareCard } from '@/components/cards/ShareCard';
import { useQuery } from '@tanstack/react-query';
import { getDb } from '@/db/client';
import { workoutCard, musclesFor } from '@/features/cards/stats';
import { CountUp } from '@/components/ui/CountUp';

import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  ConfirmDialog,
  ErrorState,
  QueryState,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { LogoMark } from '@/components/brand/Logo';
import { Reveal, Meter } from '@/components/ui/Feedback';
import { TrophyIcon } from '@/components/ui/icons';
import { useStyles, useTheme } from '@/design/theme';
import { spacing, type Theme } from '@/design/tokens';
import { useProfile } from '@/features/profile/profileStore';
import { SET_TYPE_MARKS } from '@/features/routines/types';
import { ExerciseBadge } from '@/features/exercises/components/ExerciseGuide';
import {
  numberedSets,
  countCompletedSets,
  elapsedMs,
  workoutVolumeKg,
} from '@/features/workout/engine';
import { formatSet, type DisplayUnits } from '@/features/workout/format';
import { useDeleteWorkout, useWorkoutDetail } from '@/features/workout/hooks';
import { RECORD_LABELS, formatRecordValue } from '@/features/workout/records';
import type { Workout } from '@/features/workout/types';
import type { WorkoutRecord } from '@/features/workout/workoutRepo';
import { useGoBack } from '@/lib/navigation';
import { formatDay, formatDuration, formatTimeOfDay } from '@/lib/time';
import { formatWeight } from '@/lib/units';

/** A finished workout: shown right after finishing and when opened from history. */
export default function WorkoutSummaryScreen() {
  const { id, finished } = useLocalSearchParams<{ id: string; finished?: string }>();
  const goBack = useGoBack();
  const detail = useWorkoutDetail(id);
  const remove = useDeleteWorkout();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const justFinished = finished === '1';

  return (
    <Screen
      title={justFinished ? 'Workout saved' : 'Workout'}
      onBack={goBack}
      testID="summary-screen"
      footer={
        justFinished ? (
          <Button variant="primary" label="Done" onPress={goBack} testID="summary-done" />
        ) : undefined
      }
    >
      <QueryState
        query={detail}
        isEmpty={(value) => value === null}
        empty={<ErrorState message="This workout could not be found." />}
      >
        {(value) =>
          value ? (
            <>
              <Summary
                justFinished={justFinished}
                workout={value.workout}
                records={value.records}
              />
              {remove.isError && (
                <ErrorState message="The workout could not be deleted. Try again." />
              )}
              <Button
                variant="danger"
                label="Delete workout"
                onPress={() => setConfirmDelete(true)}
                testID="summary-delete"
              />
            </>
          ) : null
        }
      </QueryState>

      <ConfirmDialog
        visible={confirmDelete}
        title="Delete this workout?"
        message="Its sets and any records it set will be removed. This cannot be undone."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          remove.mutate(id, { onSuccess: goBack });
        }}
      />
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={statStyles.stat}>
      <AppText variant="heading" tabular>
        {value}
      </AppText>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
    </View>
  );
}

const statStyles = StyleSheet.create({ stat: { flex: 1, gap: 2 } });

function Summary({
  workout,
  records,
  justFinished,
}: {
  justFinished: boolean;
  workout: Workout;
  records: WorkoutRecord[];
}) {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();
  const profile = useProfile();
  const units: DisplayUnits = useMemo(
    () => ({ weight: profile.weightUnit, distance: profile.distanceUnit }),
    [profile.weightUnit, profile.distanceUnit],
  );
  const [show, setShow] = useState(justFinished);
  const muscles = useQuery({
    queryKey: ['workouts', 'card-muscles', workout.id],
    queryFn: () => musclesFor(getDb(), workout.id),
    enabled: show,
  });
  const completed = countCompletedSets(workout);
  const total = workout.exercises.reduce((n, e) => n + e.sets.length, 0);
  const endedAt = workout.endedAt ?? workout.startedAt;
  const volumeKg = workoutVolumeKg(workout);
  // First-time values are baselines to beat later, not records, so they are not listed.
  const improvements = records.filter((record) => record.previousValue !== null);

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        {justFinished && (
          <Reveal kind="success">
            <LogoMark size={54} reverse />
          </Reveal>
        )}
        <View style={{ flex: 1 }}>
          <AppText variant="title" accessibilityRole="header">
            {workout.name}
          </AppText>
          <AppText variant="label" tone="muted">
            {formatDay(endedAt, true)} · {formatTimeOfDay(workout.startedAt)}
          </AppText>
        </View>
      </View>

      <View style={styles.stats}>
        <Stat label="Time" value={formatDuration(elapsedMs(workout, endedAt))} />
        <View style={statStyles.stat} accessible accessibilityLabel={completed + ' sets'}>
          <CountUp value={completed} fromZero={justFinished} />
          <AppText variant="caption" tone="muted">
            Sets
          </AppText>
        </View>
        {volumeKg > 0 && <Stat label="Volume" value={formatWeight(volumeKg, units.weight)} />}
      </View>

      {justFinished && total > 0 && (
        <Meter fraction={completed / total} label={completed + ' of ' + total + ' sets complete'} />
      )}
      {show ? (
        <QueryState query={muscles}>
          {(names) => <ShareCard data={workoutCard(workout, records, units.weight, names)} />}
        </QueryState>
      ) : (
        <Button label="View workout card" onPress={() => setShow(true)} />
      )}
      {improvements.length > 0 && (
        <>
          <Reveal kind="success" enabled={justFinished}>
            <SectionHeader title={improvements.length === 1 ? 'New record' : 'New records'} />
          </Reveal>
          {improvements.map((record) => (
            <View key={`${record.exerciseId}-${record.kind}`} style={styles.record}>
              <TrophyIcon size={22} weight="fill" color={colors.accent} />
              <View style={styles.recordText}>
                <AppText variant="bodyStrong">
                  {record.exerciseName}: {formatRecordValue(record.kind, record.value, units)}
                </AppText>
                <AppText variant="label" tone="muted">
                  {RECORD_LABELS[record.kind]}
                  {record.kind === 'est_1rm' ? ' (an estimate)' : ''}, up from{' '}
                  {formatRecordValue(record.kind, record.previousValue ?? 0, units)}
                </AppText>
              </View>
            </View>
          ))}
        </>
      )}

      {workout.exercises.map((exercise) => {
        return (
          <View key={exercise.id} style={styles.exercise}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <ExerciseBadge id={exercise.exerciseId} name={exercise.exerciseName} />
              <AppText variant="heading" style={{ flex: 1 }}>
                {exercise.exerciseName}
              </AppText>
            </View>
            {exercise.notes ? <AppText tone="muted">{exercise.notes}</AppText> : null}
            {numberedSets(exercise.sets).map(({ set, workingNumber }) => {
              const mark =
                set.setType === 'normal' ? String(workingNumber) : SET_TYPE_MARKS[set.setType];
              return (
                <View key={set.id} style={styles.set}>
                  <AppText variant="label" tone="muted" tabular style={styles.setMark}>
                    {mark}
                  </AppText>
                  <AppText tabular style={{ flex: 1 }}>
                    {formatSet(exercise.trackingType, set, units)}
                    {set.rpe !== null ? ` · RPE ${set.rpe}` : ''}
                  </AppText>
                </View>
              );
            })}
          </View>
        );
      })}

      {workout.notes ? (
        <View>
          <AppText variant="label" tone="muted">
            Notes
          </AppText>
          <AppText>{workout.notes}</AppText>
        </View>
      ) : null}
    </>
  );
}

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    stats: {
      flexDirection: 'row',
      gap: spacing.lg,
      paddingVertical: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    record: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
    recordText: { flex: 1 },
    exercise: { gap: spacing.xs },
    set: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
    setMark: { width: 24, textAlign: 'center' },
  });
