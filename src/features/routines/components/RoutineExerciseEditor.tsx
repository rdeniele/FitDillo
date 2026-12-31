import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, ChipGroup, IconButton, PressableScale, Stepper } from '@/components/ui';
import { ArrowDownIcon, ArrowUpIcon, TrashIcon } from '@/components/ui/icons';
import { useStyles } from '@/design/theme';
import { radius, spacing, touchTarget, type Theme } from '@/design/tokens';
import { TRACKING_FIELDS } from '@/features/exercises/catalog';
import { ExerciseBadge } from '@/features/exercises/components/ExerciseGuide';
import { NumericInput } from '@/features/workout/components/NumericInput';
import { weightColumnLabel } from '@/features/workout/format';
import { formatSeconds } from '@/lib/time';
import {
  formatNumber,
  fromKg,
  parseDecimal,
  parseWholeNumber,
  toKg,
  type WeightUnit,
} from '@/lib/units';

import { MAX_SETS, nextSetType } from '../draft';
import { SET_TYPE_LABELS, type RoutineExercise, type RoutineSet } from '../types';

export interface RoutineExerciseEditorProps {
  exercise: RoutineExercise;
  weightUnit: WeightUnit;
  isFirst: boolean;
  isLast: boolean;
  onSetCount: (id: string, count: number) => void;
  onRepRange: (id: string, min: number | null, max: number | null) => void;
  onRest: (id: string, seconds: number | null) => void;
  onSetChange: (id: string, setId: string, patch: Partial<RoutineSet>) => void;
  onMove: (id: string, offset: -1 | 1) => void;
  onRemove: (id: string) => void;
  onReplace: (id: string) => void;
  loads?: number[];
  placeName?: string;
}

const REST_STEP_SECONDS = 15;

function RoutineExerciseEditorComponent({
  exercise,
  weightUnit,
  isFirst,
  isLast,
  onSetCount,
  onRepRange,
  onRest,
  onSetChange,
  onMove,
  onRemove,
  onReplace,
  loads,
  placeName,
}: RoutineExerciseEditorProps) {
  const styles = useStyles(createStyles);
  const [showSets, setShowSets] = useState(false);
  const fields = TRACKING_FIELDS[exercise.trackingType];
  const hasReps = fields.includes('reps');
  const hasWeight = fields.includes('weight');
  const first = exercise.sets[0];

  return (
    <View style={styles.block} testID={`routine-exercise-${exercise.exerciseId}`}>
      <View style={styles.header}>
        <ExerciseBadge id={exercise.exerciseId} name={exercise.exerciseName} />
        <AppText variant="bodyStrong" style={styles.name}>
          {exercise.exerciseName}
        </AppText>
        <IconButton
          icon={ArrowUpIcon}
          label={`Move ${exercise.exerciseName} up`}
          tone="muted"
          disabled={isFirst}
          onPress={() => onMove(exercise.id, -1)}
        />
        <IconButton
          icon={ArrowDownIcon}
          label={`Move ${exercise.exerciseName} down`}
          tone="muted"
          disabled={isLast}
          onPress={() => onMove(exercise.id, 1)}
        />
        <IconButton
          icon={TrashIcon}
          label={`Remove ${exercise.exerciseName}`}
          tone="danger"
          onPress={() => onRemove(exercise.id)}
        />
      </View>

      <Stepper
        label="Sets"
        value={exercise.sets.length}
        min={1}
        max={MAX_SETS}
        onChange={(count) => onSetCount(exercise.id, count)}
      />

      {hasReps && (
        <View style={styles.range}>
          <AppText variant="label" tone="muted" style={styles.rangeLabel}>
            Reps (optional)
          </AppText>
          <NumericInput
            value={first?.repsMin ?? null}
            onChange={(min) => onRepRange(exercise.id, min, first?.repsMax ?? null)}
            parse={parseWholeNumber}
            format={String}
            keyboardType="number-pad"
            placeholder="from"
            accessibilityLabel={`Fewest reps for ${exercise.exerciseName}`}
            testID={`routine-reps-min-${exercise.exerciseId}`}
          />
          <AppText tone="muted">to</AppText>
          <NumericInput
            value={first?.repsMax ?? null}
            onChange={(max) => onRepRange(exercise.id, first?.repsMin ?? null, max)}
            parse={parseWholeNumber}
            format={String}
            keyboardType="number-pad"
            placeholder="to"
            accessibilityLabel={`Most reps for ${exercise.exerciseName}`}
            testID={`routine-reps-max-${exercise.exerciseId}`}
          />
        </View>
      )}

      <Stepper
        label="Rest between sets"
        value={exercise.restSeconds ?? 0}
        min={0}
        max={600}
        step={REST_STEP_SECONDS}
        format={(seconds) => (seconds === 0 ? 'Default' : formatSeconds(seconds))}
        onChange={(seconds) => onRest(exercise.id, seconds === 0 ? null : seconds)}
      />

      <Button
        variant="ghost"
        label={showSets ? 'Hide details' : 'Set details and exercise options'}
        onPress={() => setShowSets(!showSets)}
      />

      {showSets && (
        <Button
          label="Replace exercise"
          variant="ghost"
          onPress={() => onReplace(exercise.id)}
          testID={`routine-replace-${exercise.exerciseId}`}
        />
      )}
      {showSets &&
        hasWeight &&
        loads &&
        loads.length > 0 &&
        exercise.sets.some((set) => set.weightKg === null && set.setType === 'normal') && (
          <>
            <AppText variant="label" tone="muted">
              {placeName} · Fill empty working sets
            </AppText>
            <ChipGroup
              label="Fill empty working sets"
              selected={[]}
              options={[...new Set(loads)]
                .sort((a, b) => a - b)
                .map((kg) => ({
                  value: String(kg),
                  label: formatNumber(fromKg(kg, weightUnit), 3) + ' ' + weightUnit,
                }))}
              onToggle={(kg) => {
                for (const set of exercise.sets) {
                  if (set.setType === 'normal' && set.weightKg === null)
                    onSetChange(exercise.id, set.id, { weightKg: Number(kg) });
                }
              }}
            />
          </>
        )}
      {showSets &&
        exercise.sets.map((set, position) => (
          <View key={set.id} style={styles.setRow}>
            <AppText variant="label" tone="muted" tabular style={styles.setNumber}>
              {position + 1}
            </AppText>
            <PressableScale
              accessibilityLabel={`Set ${position + 1} is a ${SET_TYPE_LABELS[set.setType]}. Change type`}
              onPress={() =>
                onSetChange(exercise.id, set.id, { setType: nextSetType(set.setType) })
              }
              style={styles.setType}
            >
              <AppText variant="label" tone={set.setType === 'normal' ? 'default' : 'accent'}>
                {SET_TYPE_LABELS[set.setType]}
              </AppText>
            </PressableScale>
            {hasWeight && (
              <NumericInput
                value={set.weightKg}
                onChange={(weightKg) => onSetChange(exercise.id, set.id, { weightKg })}
                parse={(text) => {
                  const typed = parseDecimal(text);
                  return typed === null ? null : toKg(typed, weightUnit);
                }}
                format={(kg) => formatNumber(fromKg(kg, weightUnit))}
                placeholder={weightColumnLabel(exercise.trackingType, weightUnit)}
                accessibilityLabel={`Target weight for set ${position + 1} in ${weightUnit}`}
              />
            )}
          </View>
        ))}
    </View>
  );
}

export const RoutineExerciseEditor = memo(RoutineExerciseEditorComponent);

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    block: {
      gap: spacing.sm,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    header: { flexDirection: 'row', alignItems: 'center' },
    name: { flex: 1, marginLeft: 8 },
    range: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    rangeLabel: { flex: 1.4 },
    setRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    setNumber: { width: 24, textAlign: 'center' },
    setType: {
      flex: 1.6,
      minHeight: touchTarget,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
      borderRadius: radius.sm,
      backgroundColor: colors.surfaceMuted,
    },
  });
