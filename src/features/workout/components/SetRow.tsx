import { memo, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, PressableScale } from '@/components/ui';
import { CheckIcon } from '@/components/ui/icons';
import { useStyles, useTheme } from '@/design/theme';
import { radius, spacing, touchTarget, type Theme } from '@/design/tokens';
import { TRACKING_FIELDS, type SetField } from '@/features/exercises/catalog';
import type { TrackingType } from '@/features/exercises/types';
import { SET_TYPE_LABELS, SET_TYPE_MARKS } from '@/features/routines/types';
import { hapticTick, hapticWarning } from '@/lib/haptics';
import { Reveal } from '@/components/ui/Feedback';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { formatSeconds, parseSeconds } from '@/lib/time';
import {
  formatNumber,
  fromKg,
  fromMetres,
  parseDecimal,
  parseWholeNumber,
  toKg,
  toMetres,
} from '@/lib/units';

import { useActiveWorkoutStore } from '../activeWorkoutStore';
import { isSetLoggable } from '../engine';
import { formatRepTarget, formatSet, type DisplayUnits } from '../format';
import type { SetValues, WorkoutSet } from '../types';
import { NumericInput } from './NumericInput';

export const SET_COLUMN_WIDTH = 44;

export interface SetRowProps {
  set: WorkoutSet;
  workoutExerciseId: string;
  trackingType: TrackingType;
  /** Number among working sets, shown unless the set has a special type. */
  number: number;
  /** The same set from the last session of this exercise, if there was one. */
  previous: SetValues | undefined;
  /** Must be referentially stable, or every row re-renders on each keystroke. */
  units: DisplayUnits;
  /** Rest to start when this set is completed. Zero starts none. */
  restSeconds: number;
  onOpenOptions: (setId: string) => void;
}

function SetRowComponent({
  set,
  workoutExerciseId,
  trackingType,
  number,
  previous,
  units,
  restSeconds,
  onOpenOptions,
}: SetRowProps) {
  const styles = useStyles(createStyles);
  const { colors } = useTheme();
  const [attemptedEmpty, setMissingValues] = useState(false);
  const missingValues = attemptedEmpty && !isSetLoggable(trackingType, set);

  const done = set.completedAt !== null;
  const reduced = useReducedMotion();
  const mark = set.setType === 'normal' ? String(number) : SET_TYPE_MARKS[set.setType];
  const setName = set.setType === 'normal' ? `set ${number}` : SET_TYPE_LABELS[set.setType];
  const previousText = previous ? formatSet(trackingType, previous, units) : '';

  // Store actions are stable, so this row re-renders only when its own props change.
  const change = (patch: Partial<WorkoutSet>) => {
    setMissingValues(false);
    useActiveWorkoutStore.getState().updateSet(workoutExerciseId, set.id, patch);
  };

  const toggle = () => {
    const accepted = useActiveWorkoutStore
      .getState()
      .toggleSet(workoutExerciseId, set.id, restSeconds);
    setMissingValues(!accepted);
    // Fired with the visual change, and only when a set was actually completed.
    if (accepted && !done) hapticTick();
    if (!accepted && !attemptedEmpty) hapticWarning();
  };

  const fields: Record<SetField, () => ReactElement> = {
    weight: () => (
      <NumericInput
        key={units.weight}
        value={set.weightKg}
        onChange={(weightKg) => change({ weightKg })}
        parse={(text) => {
          const typed = parseDecimal(text);
          return typed === null ? null : toKg(typed, units.weight);
        }}
        format={(kg) => formatNumber(fromKg(kg, units.weight))}
        placeholder={
          previous?.weightKg != null
            ? formatNumber(fromKg(previous.weightKg, units.weight))
            : set.targetWeightKg !== null
              ? formatNumber(fromKg(set.targetWeightKg, units.weight))
              : undefined
        }
        accessibilityLabel={`Weight in ${units.weight}, ${setName}`}
        invalid={missingValues && set.weightKg === null && trackingType === 'weight_reps'}
        testID={`set-weight-${set.id}`}
      />
    ),
    reps: () => (
      <NumericInput
        key="reps"
        value={set.reps}
        onChange={(reps) => change({ reps })}
        parse={parseWholeNumber}
        format={String}
        keyboardType="number-pad"
        placeholder={
          formatRepTarget(set.targetRepsMin, set.targetRepsMax) ||
          (previous?.reps != null ? String(previous.reps) : undefined)
        }
        accessibilityLabel={`Reps, ${setName}`}
        invalid={missingValues && set.reps === null}
        testID={`set-reps-${set.id}`}
      />
    ),
    duration: () => (
      <NumericInput
        key="duration"
        value={set.durationS}
        onChange={(durationS) => change({ durationS })}
        // A full stop works as the separator too, since number pads often lack a colon.
        parse={(text) => parseSeconds(text.replace('.', ':'))}
        format={formatSeconds}
        keyboardType="numbers-and-punctuation"
        placeholder={previous?.durationS != null ? formatSeconds(previous.durationS) : 'm:ss'}
        accessibilityLabel={`Time as minutes and seconds, ${setName}`}
        invalid={missingValues && set.durationS === null && trackingType === 'duration'}
        testID={`set-duration-${set.id}`}
      />
    ),
    distance: () => (
      <NumericInput
        key="distance"
        value={set.distanceM}
        onChange={(distanceM) => change({ distanceM })}
        parse={(text) => {
          const typed = parseDecimal(text);
          return typed === null ? null : toMetres(typed, units.distance);
        }}
        format={(metres) => formatNumber(fromMetres(metres, units.distance))}
        placeholder={
          previous?.distanceM != null
            ? formatNumber(fromMetres(previous.distanceM, units.distance))
            : undefined
        }
        accessibilityLabel={`Distance in ${units.distance}, ${setName}`}
        invalid={missingValues && set.distanceM === null && set.durationS === null}
        testID={`set-distance-${set.id}`}
      />
    ),
  };

  return (
    <View>
      <View style={[styles.row, done && styles.rowDone]}>
        <PressableScale
          accessibilityLabel={`Options for ${setName}`}
          onPress={() => onOpenOptions(set.id)}
          style={styles.setMark}
          testID={`set-options-${set.id}`}
        >
          <AppText variant="bodyStrong" tone={set.setType === 'normal' ? 'default' : 'accent'}>
            {mark}
          </AppText>
        </PressableScale>

        <PressableScale
          testID={'set-previous-' + set.id}
          disabled={!previous || done}
          accessibilityLabel={
            previousText
              ? (done ? 'Last time: ' : 'Fill blank fields from last time: ') + previousText
              : 'No previous set'
          }
          style={[styles.previous, { minHeight: touchTarget, justifyContent: 'center' }]}
          onPress={() => {
            if (!previous || done) return;
            change({
              weightKg: set.weightKg ?? previous.weightKg,
              reps: set.reps ?? previous.reps,
              durationS: set.durationS ?? previous.durationS,
              distanceM: set.distanceM ?? previous.distanceM,
            });
            hapticTick();
          }}
        >
          <AppText
            variant="label"
            tone={previous && !done ? 'accent' : 'muted'}
            tabular
            numberOfLines={2}
          >
            {previousText || '–'}
          </AppText>
        </PressableScale>

        {TRACKING_FIELDS[trackingType].map((field) => fields[field]())}

        <PressableScale
          accessibilityRole="checkbox"
          accessibilityLabel={done ? `Undo ${setName}` : `Complete ${setName}`}
          accessibilityState={{ checked: done }}
          onPress={toggle}
          style={[styles.check, done && styles.checkDone]}
          testID={`set-done-${set.id}`}
        >
          <Animated.View
            style={{
              transform: [{ scale: done || reduced ? 1 : 0.8 }],
              transitionProperty: 'transform',
              transitionDuration: reduced ? 0 : 120,
              transitionTimingFunction: 'ease-out',
            }}
          >
            <CheckIcon size={22} weight="bold" color={done ? colors.onAccent : colors.textMuted} />
          </Animated.View>
        </PressableScale>
      </View>
      {missingValues && (
        <Reveal kind="error">
          <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
            Fill in this set before marking it done.
          </AppText>
        </Reveal>
      )}
    </View>
  );
}

/** Rows re-render only when their own set changes, not on every keystroke elsewhere. */
export const SetRow = memo(SetRowComponent);

const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radius.sm,
    },
    rowDone: { backgroundColor: colors.surfaceMuted },
    setMark: {
      backgroundColor: colors.surfaceMuted,
      width: SET_COLUMN_WIDTH,
      height: touchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
    },
    previous: { flex: 1.2 },
    check: {
      width: touchTarget,
      height: touchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surface,
    },
    checkDone: { borderColor: colors.accent, backgroundColor: colors.accent },
  });
