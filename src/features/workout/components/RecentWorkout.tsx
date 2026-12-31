import { View } from 'react-native';
import { AppText, PressableScale } from '@/components/ui';
import { CaretRightIcon, TrophyIcon } from '@/components/ui/icons';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens';
import { ExerciseIcon } from '@/features/exercises/components/ExerciseGuide';
import { useExercise } from '@/features/exercises/hooks';
import { motionAssets } from '@/features/exercises/motionAssets';
import { formatDay, formatDuration } from '@/lib/time';
import { formatWeight, type WeightUnit } from '@/lib/units';
import { useWorkoutDetail } from '../hooks';
import type { WorkoutSummary } from '../types';

function CustomThumbnail({ id }: { id: string }) {
  const { data } = useExercise(id);
  return <ExerciseIcon id={data?.iconId} size={36} />;
}

export function RecentWorkout({
  summary,
  unit,
  onPress,
}: {
  summary: WorkoutSummary;
  unit: WeightUnit;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const { data } = useWorkoutDetail(summary.id);
  const exercises = data?.workout.exercises ?? [];
  const more = exercises.length - 3;
  const stats = [
    formatDuration(summary.durationMs),
    summary.setCount + (summary.setCount === 1 ? ' set' : ' sets'),
  ];
  if (summary.volumeKg > 0) stats.push(formatWeight(summary.volumeKg, unit));
  return (
    <PressableScale
      onPress={onPress}
      testID="latest-workout"
      accessibilityHint="Open all exercises and sets"
      style={{
        gap: spacing.md,
        paddingBottom: spacing.lg,
        borderBottomColor: colors.border,
        borderBottomWidth: 1,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <AppText variant="caption" tone="muted">
            {formatDay(summary.endedAt)}
          </AppText>
          <AppText variant="heading">{summary.name}</AppText>
        </View>
        <CaretRightIcon size={20} color={colors.textMuted} />
      </View>
      <View
        style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm }}
      >
        <AppText variant="labelStrong" tabular>
          {stats.join('  ·  ')}
        </AppText>
        {summary.recordCount > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <TrophyIcon size={16} color={colors.accent} />
            <AppText variant="label" tone="accent">
              {summary.recordCount} {summary.recordCount === 1 ? 'record' : 'records'}
            </AppText>
          </View>
        )}
      </View>
      {exercises.slice(0, 3).map((exercise) => (
        <View
          key={exercise.id}
          style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}
        >
          {motionAssets[exercise.exerciseId] ? (
            <ExerciseIcon id={exercise.exerciseId} size={36} />
          ) : (
            <CustomThumbnail id={exercise.exerciseId} />
          )}
          <AppText variant="label" style={{ flex: 1 }}>
            {exercise.exerciseName}
          </AppText>
          <AppText variant="label" tone="muted">
            {exercise.sets.length} {exercise.sets.length === 1 ? 'set' : 'sets'}
          </AppText>
        </View>
      ))}
      {more > 0 && (
        <AppText variant="labelStrong" tone="accent">
          + {more} more {more === 1 ? 'exercise' : 'exercises'}
        </AppText>
      )}
    </PressableScale>
  );
}
