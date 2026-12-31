import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { AppText, Chip, PressableScale } from '@/components/ui';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens';
import { hapticTick } from '@/lib/haptics';
import { formatDay, formatDuration } from '@/lib/time';
import type { WorkoutSummary } from '../types';

/** One bar per completed session, even when two were logged on the same day. */
export function SessionTrend({ workouts }: { workouts: WorkoutSummary[] }) {
  const { colors } = useTheme();
  const router = useRouter();
  const reduced = useReducedMotion();
  const [metric, setMetric] = useState<'Sets' | 'Minutes'>('Sets');
  const sessions = workouts.slice().reverse();
  const valueOf = (workout: WorkoutSummary) =>
    metric === 'Sets' ? workout.setCount : workout.durationMs / 60000;
  const max = Math.max(...sessions.map(valueOf)) || 1;
  return (
    <View style={{ gap: spacing.md, paddingBottom: spacing.xl }}>
      <View
        style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}
      >
        {(['Sets', 'Minutes'] as const).map((choice) => (
          <Chip
            key={choice}
            label={choice}
            selected={choice === metric}
            onPress={() => {
              if (choice === metric) return;
              setMetric(choice);
              hapticTick();
            }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        {sessions.map((workout, i) => {
          const value = valueOf(workout);
          const date = new Date(workout.endedAt);
          const spoken = metric === 'Sets' ? value + ' sets' : formatDuration(workout.durationMs);
          return (
            <PressableScale
              key={workout.id}
              style={{ flex: 1, alignItems: 'center', gap: spacing.xs }}
              accessibilityLabel={workout.name + ', ' + formatDay(date) + ', ' + spoken}
              accessibilityHint="Open workout"
              onPress={() => router.push(`/workout/${workout.id}`)}
            >
              <AppText variant="caption" tabular>
                {value > 0 && value < 1 ? '<1' : Math.round(value)}
              </AppText>
              <View
                style={{
                  width: '54%',
                  maxWidth: 42,
                  height: 82,
                  justifyContent: 'flex-end',
                  backgroundColor: colors.surfaceMuted,
                  borderRadius: 6,
                }}
              >
                <Animated.View
                  key={metric}
                  style={[
                    {
                      height: `${(100 * value) / max}%`,
                      backgroundColor: colors.accent,
                      borderRadius: 6,
                    },
                    !reduced && {
                      transformOrigin: 'center bottom',
                      animationName: {
                        from: { transform: [{ scaleY: 0 }] },
                        to: { transform: [{ scaleY: 1 }] },
                      },
                      animationDelay: i * 32,
                      animationFillMode: 'backwards',
                      animationDuration: 340,
                      animationTimingFunction: 'ease-out',
                    },
                  ]}
                />
              </View>
              <AppText variant="caption" tone="muted" align="center">
                {date.getMonth() + 1}/{date.getDate()}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}
