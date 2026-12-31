import { useState } from 'react';
import { View } from 'react-native';
import { AppText, Button, Chip } from '@/components/ui';
import { useTheme } from '@/design/theme';
import { MUSCLE_LABELS } from '@/features/exercises/catalog';
import { BodyDiagram } from '@/features/exercises/components/MuscleMap';
import type { Muscle } from '@/features/exercises/types';
import { activityBands, muscleActivity, type MuscleLog } from '@/features/workout/muscleActivity';

const labels = {
  volume: '8+ main sets in 24 hours',
  recent: 'Under 24 hours',
  rest: '24 to 48 hours',
  older: '2 to 7 days',
};

export function Heatmap({ rows, now }: { rows: MuscleLog[]; now: number }) {
  const { name, colors } = useTheme();
  const [selection, select] = useState<Muscle | null>(null);
  const activity = muscleActivity(rows, now);
  const selected = activity.find((item) => item.muscle === selection);
  const focus = selected?.muscle ?? null;
  const toggle = (id: Muscle) => select(focus === id ? null : id);
  const palette =
    name === 'dark'
      ? { volume: '#FF787E', recent: '#FFA366', rest: '#FFE483', older: '#66D8AA' }
      : { volume: '#C42F46', recent: '#EE7622', rest: '#EDBC20', older: '#14815D' };
  return (
    <>
      <AppText variant="bodyStrong">
        Last 7 days · {activity.length} {activity.length === 1 ? 'muscle group' : 'muscle groups'}{' '}
        trained
      </AppText>
      <BodyDiagram
        focus={focus}
        toggle={toggle}
        fills={new Map(activity.map((item) => [item.muscle, palette[item.band]]))}
      />
      {selected ? (
        <View
          style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 8 }}
          accessibilityLiveRegion="polite"
        >
          <AppText variant="bodyStrong">
            {MUSCLE_LABELS[selected.muscle]} ·{' '}
            {selected.hours === 0
              ? 'Less than an hour ago'
              : selected.hours === 1
                ? '1 hour ago'
                : selected.hours + ' hours ago'}
          </AppText>
          <AppText>
            {sets(selected.direct, 'main')} · {sets(selected.supporting, 'supporting')} in 7 days
          </AppText>
          <AppText tone="muted">{sets(selected.recentDirect, 'main')} in the last 24 hours</AppText>
          <Button label="Show full body" compact onPress={() => select(null)} />
        </View>
      ) : (
        <AppText tone="muted">
          {activity.length
            ? 'Tap a colored muscle or its name to see set counts. Gray means no logged work in this period.'
            : 'No muscle activity logged in the last 7 days. Finish a workout with a working set and assigned muscles to light up the map.'}
        </AppText>
      )}
      {activityBands.map((band) => {
        const items = activity.filter((item) => item.band === band);
        if (!items.length) return null;
        return (
          <View key={band} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: palette[band] }}
              />
              <AppText variant="labelStrong" accessibilityRole="header">
                {labels[band]}
              </AppText>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {items.map(({ muscle }) => (
                <Chip
                  key={muscle}
                  testID={'activity-' + muscle}
                  label={MUSCLE_LABELS[muscle]}
                  selected={focus === muscle}
                  onPress={() => toggle(muscle)}
                />
              ))}
            </View>
          </View>
        );
      })}
      <AppText variant="caption" tone="muted">
        Time starts when a workout ends. Each completed set counts for its main and supporting
        muscles. Warm-ups are excluded. Red marks eight or more main sets in 24 hours. These colors
        describe training history and cannot measure recovery.
      </AppText>
    </>
  );
}
function sets(count: number, role: string) {
  return count + ' ' + role + (count === 1 ? ' set' : ' sets');
}
