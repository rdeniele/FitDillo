import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens';
import type { TrackingType } from '@/features/exercises/types';
import { formatDay } from '@/lib/time';

import type { DisplayUnits } from '../format';
import { progressSeries } from '../progress';
import { formatRecordValue, RECORD_LABELS } from '../records';
import type { ExerciseSession } from '../workoutRepo';

interface Props {
  sessions: ExerciseSession[];
  tracking: TrackingType;
  units: DisplayUnits;
}

export function ProgressChart({ sessions, tracking, units }: Props) {
  const { colors } = useTheme();
  const { kind, points } = progressSeries(tracking, sessions);
  if (points.length < 2) return null;
  const peak = Math.max(...points.map((point) => point.value));

  return (
    <View style={{ gap: spacing.sm, paddingVertical: spacing.md }} testID="progress-chart">
      <AppText variant="bodyStrong">{RECORD_LABELS[kind]} per workout</AppText>
      <AppText variant="caption" tone="muted">
        Recent sessions, excluding warm-ups
      </AppText>
      {points.map(({ workoutId, endedAt, value }) => {
        const date = formatDay(endedAt, true);
        const label = formatRecordValue(kind, value, units);
        return (
          <View key={workoutId} accessible accessibilityLabel={date + ', ' + label}>
            <View
              style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' }}
            >
              <AppText variant="label" tone="muted">
                {date}
              </AppText>
              <AppText variant="labelStrong">{label}</AppText>
            </View>
            <View style={{ backgroundColor: colors.surfaceMuted, height: 8, borderRadius: 4 }}>
              <View
                style={{
                  backgroundColor: colors.accent,
                  height: 8,
                  borderRadius: 4,
                  width: `${(100 * value) / peak}%`,
                }}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}
