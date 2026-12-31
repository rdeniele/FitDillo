import { memo, useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  ActionSheet,
  AppText,
  Button,
  ChipGroup,
  ConfirmDialog,
  IconButton,
  PressableScale,
  TextField,
  type SheetAction,
} from '@/components/ui';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ArrowsLeftRightIcon,
  DotsThreeIcon,
  PlusIcon,
  PencilSimpleIcon,
  BarbellIcon,
  TimerIcon,
  TargetIcon,
  TrashIcon,
} from '@/components/ui/icons';
import { useStyles, useTheme } from '@/design/theme';
import { radius, spacing, touchTarget, type Theme } from '@/design/tokens';
import { TRACKING_FIELDS, type SetField } from '@/features/exercises/catalog';
import { ExerciseBadge } from '@/features/exercises/components/ExerciseGuide';
import { SET_TYPES, SET_TYPE_LABELS } from '@/features/routines/types';
import { REST_CHOICES } from '@/features/settings/settingsStore';
import { formatSeconds } from '@/lib/time';

import { useActiveWorkoutStore } from '../activeWorkoutStore';
import { numberedSets } from '../engine';
import { weightColumnLabel, type DisplayUnits } from '../format';
import type { WorkoutExercise, WorkoutSet } from '../types';
import { SET_COLUMN_WIDTH, SetRow } from './SetRow';
import { WorkoutTarget } from './WorkoutTarget';

export interface ExerciseCardProps {
  exercise: WorkoutExercise;
  /** Finished sets from the last session of this exercise. */
  previous: WorkoutSet[] | undefined;
  previousStart: number;
  units: DisplayUnits;
  defaultRestSeconds: number;
  isFirst: boolean;
  isLast: boolean;
  /** Asks the screen to open the exercise picker for a substitution. */
  onReplace: (workoutExerciseId: string) => void;
  onEstimate?: (id: string) => void;
}

const describeRest = (seconds: number) => (seconds === 0 ? 'Off' : formatSeconds(seconds));

function ExerciseCardComponent({
  exercise,
  previous,
  previousStart,
  units,
  defaultRestSeconds,
  isFirst,
  isLast,
  onReplace,
  onEstimate,
}: ExerciseCardProps) {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [weightOpen, setWeightOpen] = useState(false);
  const [override, setOverride] = useState<DisplayUnits['weight'] | null>(null);
  const localUnits = useMemo(
    () => (override ? { ...units, weight: override } : units),
    [units, override],
  );
  const [restOpen, setRestOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const supportsTarget =
    exercise.trackingType === 'weight_reps' || exercise.trackingType === 'reps_only';
  const [ratingId, setRatingId] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [optionsSetId, setOptionsSetId] = useState<string | null>(null);
  const openSetOptions = useCallback((setId: string) => setOptionsSetId(setId), []);

  const store = useActiveWorkoutStore.getState();
  const restSeconds = exercise.restSeconds ?? defaultRestSeconds;
  const hasLoggedSets = exercise.sets.some((set) => set.completedAt !== null);
  const optionsSet = exercise.sets.find((set) => set.id === optionsSetId);

  const columnLabels: Record<SetField, string> = {
    weight: weightColumnLabel(exercise.trackingType, localUnits.weight),
    reps: 'Reps',
    duration: 'Time',
    distance: units.distance,
  };

  const menuActions: SheetAction[] = [
    ...(onEstimate &&
    TRACKING_FIELDS[exercise.trackingType].includes('reps') &&
    exercise.sets.some((s) => s.completedAt === null && s.reps === null)
      ? [
          {
            label: 'Estimate reps from video',
            onPress: () => onEstimate(exercise.id),
          },
        ]
      : []),
    {
      label: 'Replace exercise',
      icon: ArrowsLeftRightIcon,
      onPress: () => onReplace(exercise.id),
    },
    { label: 'Rest timer', icon: TimerIcon, onPress: () => setRestOpen(true) },
    {
      label: exercise.notes ? 'Edit exercise note' : 'Add exercise note',
      onPress: () => setEditingNote(true),
      testID: 'edit-exercise-note',
    },
    ...(isFirst
      ? []
      : [
          {
            label: 'Move up',
            icon: ArrowUpIcon,
            onPress: () => store.moveExercise(exercise.id, -1),
          },
        ]),
    ...(isLast
      ? []
      : [
          {
            label: 'Move down',
            icon: ArrowDownIcon,
            onPress: () => store.moveExercise(exercise.id, 1),
          },
        ]),
    {
      label: 'Remove exercise',
      icon: TrashIcon,
      destructive: true,
      // Only ask when there is logged work to lose.
      onPress: () => (hasLoggedSets ? setConfirmRemove(true) : store.removeExercise(exercise.id)),
      testID: 'remove-exercise',
    },
  ];

  const restActions: SheetAction[] = [
    {
      label: `Use my default (${describeRest(defaultRestSeconds)})`,
      selected: exercise.restSeconds === null,
      onPress: () => store.setExerciseRest(exercise.id, null),
    },
    ...REST_CHOICES.map((seconds) => ({
      label: describeRest(seconds),
      selected: exercise.restSeconds === seconds,
      onPress: () => store.setExerciseRest(exercise.id, seconds),
    })),
  ];

  const setActions: SheetAction[] = optionsSet
    ? [
        ...SET_TYPES.map((setType) => ({
          label: SET_TYPE_LABELS[setType],
          selected: optionsSet.setType === setType,
          onPress: () => store.updateSet(exercise.id, optionsSet.id, { setType }),
        })),
        {
          label: optionsSet.rpe === null ? 'Rate effort (RPE)' : 'Edit effort (RPE)',
          onPress: () => setRatingId(optionsSet.id),
          testID: 'rate-effort',
        },
        {
          label: 'Remove set',
          icon: TrashIcon,
          destructive: true,
          onPress: () => store.removeSet(exercise.id, optionsSet.id),
          testID: 'remove-set',
        },
      ]
    : [];

  return (
    <View style={styles.card} testID={`workout-exercise-${exercise.exerciseId}`}>
      <View style={styles.header}>
        <ExerciseBadge id={exercise.exerciseId} name={exercise.exerciseName} />
        <AppText variant="heading" tone="accent" style={styles.name} accessibilityRole="header">
          {exercise.exerciseName}
        </AppText>
        <IconButton
          icon={DotsThreeIcon}
          weight="bold"
          label={`Options for ${exercise.exerciseName}`}
          onPress={() => setMenuOpen(true)}
          testID={`exercise-menu-${exercise.exerciseId}`}
        />
      </View>

      <View style={styles.tools}>
        <PressableScale
          accessibilityLabel={`Rest timer: ${describeRest(restSeconds)}. Change`}
          onPress={() => setRestOpen(true)}
          style={styles.rest}
        >
          <TimerIcon size={18} color={colors.textMuted} />
          <AppText variant="label" tone="muted">
            Rest {describeRest(restSeconds)}
          </AppText>
        </PressableScale>

        <PressableScale
          style={styles.rest}
          accessibilityLabel={exercise.notes ? 'Edit exercise note' : 'Add exercise note'}
          testID={`quick-note-${exercise.exerciseId}`}
          onPress={() => setEditingNote(true)}
        >
          <PencilSimpleIcon size={17} color={colors.textMuted} />
          <AppText variant="label" tone="muted">
            {exercise.notes ? 'Edit note' : 'Note'}
          </AppText>
        </PressableScale>
        {supportsTarget && (
          <PressableScale
            style={styles.rest}
            accessibilityLabel={'Next target for ' + exercise.exerciseName}
            accessibilityState={{ expanded: targetOpen }}
            testID={'target-' + exercise.exerciseId}
            onPress={() => setTargetOpen((open) => !open)}
          >
            <TargetIcon size={17} color={colors.accent} />
            <AppText variant="label" tone="accent">
              {targetOpen ? 'Hide target' : 'Target'}
            </AppText>
          </PressableScale>
        )}
      </View>
      {supportsTarget && targetOpen && (
        <WorkoutTarget
          exercise={exercise}
          units={localUnits}
          onFilled={() => setTargetOpen(false)}
        />
      )}
      {editingNote ? (
        <TextField
          label="Exercise note"
          value={exercise.notes}
          multiline
          maxLength={500}
          autoFocus
          onChangeText={(notes) => store.setExerciseNotes(exercise.id, notes)}
          onBlur={() => setEditingNote(false)}
          testID={`exercise-note-${exercise.exerciseId}`}
        />
      ) : exercise.notes ? (
        <AppText variant="label" tone="muted">
          {exercise.notes}
        </AppText>
      ) : null}

      <View style={styles.columns}>
        <AppText variant="caption" tone="muted" align="center" style={styles.setColumn}>
          Set
        </AppText>
        <AppText variant="caption" tone="muted" style={styles.previousColumn}>
          Last time
        </AppText>
        {TRACKING_FIELDS[exercise.trackingType].map((field) =>
          field === 'weight' ? (
            <PressableScale
              key={field}
              style={[styles.column, styles.unit]}
              accessibilityLabel={`Weight input in ${localUnits.weight}. Change units for ${exercise.exerciseName}`}
              onPress={() => setWeightOpen(true)}
              testID={`weight-options-${exercise.exerciseId}`}
            >
              <BarbellIcon size={16} color={colors.accent} />
              <AppText variant="labelStrong" tone="accent">
                {columnLabels.weight}
              </AppText>
            </PressableScale>
          ) : (
            <AppText
              key={field}
              variant="caption"
              tone="muted"
              align="center"
              style={styles.column}
            >
              {columnLabels[field]}
            </AppText>
          ),
        )}
        <View style={styles.checkColumn} />
      </View>

      {numberedSets(exercise.sets).map(({ set, workingNumber }, position) => {
        return (
          <View key={set.id}>
            <SetRow
              set={set}
              workoutExerciseId={exercise.id}
              trackingType={exercise.trackingType}
              number={workingNumber}
              previous={previous?.[previousStart + position]}
              units={localUnits}
              restSeconds={restSeconds}
              onOpenOptions={openSetOptions}
            />
            {ratingId === set.id ? (
              <View style={{ gap: spacing.sm, paddingVertical: spacing.sm }}>
                <AppText variant="label">Effort for this set · 1 is easy, 10 is maximal</AppText>
                <ChipGroup
                  label="Rate perceived exertion"
                  selected={set.rpe === null ? [] : [String(set.rpe)]}
                  options={Array.from({ length: 10 }, (_, i) => ({
                    value: String(i + 1),
                    label: String(i + 1),
                  }))}
                  onToggle={(value) => {
                    store.updateSet(exercise.id, set.id, { rpe: Number(value) });
                    setRatingId(null);
                  }}
                />
                {set.rpe !== null && (
                  <Button
                    compact
                    variant="ghost"
                    label="Clear rating"
                    onPress={() => {
                      store.updateSet(exercise.id, set.id, { rpe: null });
                      setRatingId(null);
                    }}
                  />
                )}
                <Button compact variant="ghost" label="Cancel" onPress={() => setRatingId(null)} />
              </View>
            ) : set.rpe !== null ? (
              <AppText variant="caption" tone="muted">
                RPE {set.rpe} / 10
              </AppText>
            ) : null}
          </View>
        );
      })}

      <Button
        label="Add set"
        style={styles.add}
        icon={<PlusIcon size={18} color={colors.accent} />}
        onPress={() => store.addSet(exercise.id)}
        testID={`add-set-${exercise.exerciseId}`}
      />

      {weightOpen && (
        <ActionSheet
          visible
          title="Weight input"
          onClose={() => setWeightOpen(false)}
          description={
            (exercise.trackingType === 'assisted_bodyweight'
              ? 'Enter the assistance the machine provides.'
              : exercise.trackingType === 'weighted_bodyweight'
                ? 'Enter only the weight added to your body weight.'
                : 'Include the bar and plates for barbell lifts. For dumbbells, log one weight or the pair total consistently.') +
            ' This unit applies to this exercise until you leave the workout screen. Saved weights stay the same.'
          }
          actions={(['kg', 'lb'] as const).map((weight) => ({
            label: weight === 'kg' ? 'Kilograms (kg)' : 'Pounds (lb)',
            selected: localUnits.weight === weight,
            onPress: () => setOverride(weight),
          }))}
        />
      )}
      <ActionSheet
        visible={menuOpen}
        title={exercise.exerciseName}
        actions={menuActions}
        onClose={() => setMenuOpen(false)}
      />
      <ActionSheet
        visible={restOpen}
        title="Rest after each set"
        actions={restActions}
        onClose={() => setRestOpen(false)}
      />
      <ActionSheet
        visible={optionsSet !== undefined}
        title="Set options"
        actions={setActions}
        onClose={() => setOptionsSetId(null)}
      />
      <ConfirmDialog
        visible={confirmRemove}
        title={`Remove ${exercise.exerciseName}?`}
        message="The sets you logged for it in this workout will be removed."
        confirmLabel="Remove"
        destructive
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          store.removeExercise(exercise.id);
        }}
      />
    </View>
  );
}

export const ExerciseCard = memo(ExerciseCardComponent);

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    card: {
      gap: spacing.xs,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    name: { flex: 1 },
    tools: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
    add: {
      backgroundColor: colors.surfaceMuted,
      borderColor: 'transparent',
      paddingVertical: spacing.sm,
      marginTop: spacing.xs,
    },
    unit: {
      minHeight: touchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      flexDirection: 'row',
    },
    rest: {
      backgroundColor: colors.surfaceMuted,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      alignSelf: 'flex-start',
      minHeight: touchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    columns: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: touchTarget,
    },
    setColumn: { width: SET_COLUMN_WIDTH },
    previousColumn: { flex: 1.2 },
    column: { flex: 1, minWidth: 56 },
    checkColumn: { width: touchTarget },
  });
