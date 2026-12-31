import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, Chip } from '@/components/ui';
import { useTheme } from '@/design/theme';
import { radius, spacing } from '@/design/tokens';
import type { TrainingEnvironment } from '@/features/environments/environmentRepo';
import { formatDay } from '@/lib/time';
import { formatWeight } from '@/lib/units';

import { formatSet, type DisplayUnits } from '../format';
import { suggestTarget } from '../progression';
import type { WorkoutExercise } from '../types';
import type { ExerciseSession } from '../workoutRepo';

interface TargetPanelProps {
  exercise: WorkoutExercise;
  sessions: ExerciseSession[];
  environment: TrainingEnvironment | null;
  equipmentIds: string[];
  units: DisplayUnits;
  now: number;
  onFill: (setId: string, target: { weightKg: number | null; reps: number }) => void;
}

export function TargetPanel({
  exercise,
  sessions,
  environment,
  equipmentIds,
  units,
  now,
  onFill,
}: TargetPanelProps) {
  const { colors } = useTheme();
  const [count, setCount] = useState<1 | 2>();
  const last = sessions[0];
  const previous = last?.sets.find((set) => set.setType === 'normal' && set.completedAt !== null);
  const first = exercise.sets.find((set) => set.setType === 'normal');
  const blank =
    first &&
    first.completedAt === null &&
    first.weightKg === null &&
    first.reps === null &&
    first.durationS === null &&
    first.distanceM === null &&
    first.rpe === null;
  const dumbbells =
    exercise.trackingType === 'weight_reps' && equipmentIds.includes('dumbbells') && !!previous;
  const suggestion =
    dumbbells && !count
      ? null
      : suggestTarget({
          exercise,
          sessions,
          environment,
          equipmentIds,
          dumbbellCount: dumbbells ? count : undefined,
          now,
        });
  const target = suggestion?.target;

  return (
    <View
      testID="target-panel"
      style={{
        backgroundColor: colors.surfaceMuted,
        borderRadius: radius.md,
        padding: spacing.md,
        gap: spacing.sm,
      }}
    >
      {environment && <AppText variant="labelStrong">{environment.name}</AppText>}
      {last && previous && (
        <AppText variant="caption" tone="muted" tabular>
          {formatDay(last.endedAt)} · First working set ·{' '}
          {formatSet(last.trackingType, previous, units)}
        </AppText>
      )}
      {dumbbells && (
        <>
          <AppText variant="labelStrong">Which weight did you log last time?</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Chip label="One dumbbell" selected={count === 1} onPress={() => setCount(1)} />
            <Chip label="Pair total" selected={count === 2} onPress={() => setCount(2)} />
          </View>
        </>
      )}
      {suggestion && (
        <View accessibilityLiveRegion="polite" style={{ gap: spacing.xs }}>
          {target && (
            <AppText variant="heading" tone="accent" tabular>
              {formatSet(
                exercise.trackingType,
                { ...target, durationS: null, distanceM: null },
                units,
              )}
            </AppText>
          )}
          {dumbbells && count === 2 && target && target.weightKg !== null && (
            <AppText variant="label" tabular>
              {formatWeight(target.weightKg / 2, units.weight)} per dumbbell
            </AppText>
          )}
          <AppText variant="label">{suggestion.reason}</AppText>
        </View>
      )}
      {target && first && blank && (
        <Button
          label="Fill working set 1"
          accessibilityHint="Enters the suggested values without completing the set."
          testID="fill-target"
          onPress={() => onFill(first.id, target)}
        />
      )}
      {target && first && !blank && (
        <AppText variant="caption" tone="muted">
          Working set 1 already has an entry.
        </AppText>
      )}
    </View>
  );
}
