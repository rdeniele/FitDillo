import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  AppText,
  ChipGroup,
  ListRow,
  PressableScale,
  QueryState,
  SectionHeader,
} from '@/components/ui';
import { useTheme } from '@/design/theme';
import { getDb } from '@/db/client';
import { progress, buckets, ranges, type Range, type Daily } from '@/features/insights/progress';
import { useProfile } from '@/features/profile/profileStore';
import { useLocalToday } from '@/lib/useLocalToday';
import { dayKey, formatDay } from '@/lib/time';
import { formatNumber, formatWeight } from '@/lib/units';
import { MUSCLES } from '@/features/exercises/types';

const training = {
  volume: 'Total lifted',
  sets: 'Working sets',
  sessions: 'Workouts',
  training: 'Training days',
};
const food = {
  kcal: 'Calories',
  protein: 'Protein',
  carbs: 'Carbs',
  fat: 'Fat',
  food: 'Food days',
};
type Metric = keyof typeof training | keyof typeof food;
const short = (d: Date) => formatDay(d).split(', ')[1];
function Chart({ days, metric, muscle }: { days: Daily[]; metric: Metric; muscle: string }) {
  const { colors } = useTheme();
  const unit = useProfile().weightUnit;
  const [index, select] = useState<number>();
  const bars = buckets(days, (d) =>
    metric === 'volume' && muscle !== 'all' ? (d.muscles.get(muscle) ?? 0) : d[metric],
  );
  const max = Math.max(...bars.map((b) => b.value));
  const total = bars.reduce((n, b) => n + b.value, 0);
  const display = (v: number) =>
    metric === 'volume'
      ? formatWeight(v, unit)
      : formatNumber(v, 1) +
        (metric === 'kcal' ? ' kcal' : ['protein', 'carbs', 'fat'].includes(metric) ? ' g' : '');
  const caption = (bar: (typeof bars)[number]) =>
    short(bar.first) +
    (bar.first === bar.last ? '' : ' – ' + short(bar.last)) +
    ' · ' +
    display(bar.value);
  const selected = index === undefined ? undefined : bars[index];
  const logged = days.reduce((n, d) => n + d.food, 0);
  return (
    <View style={{ gap: 8, backgroundColor: colors.surface, padding: 16, borderRadius: 20 }}>
      <AppText variant="label" tone="muted">
        {{ ...training, ...food }[metric]}
        {metric === 'volume' && muscle !== 'all' ? ' · ' + muscle.replaceAll('_', ' ') : ''}
      </AppText>
      <AppText variant="display" tabular>
        {display(total)}
      </AppText>
      {metric in food && metric !== 'food' && logged > 0 && (
        <AppText tone="muted">{display(total / logged)} per logged day</AppText>
      )}
      {max > 0 ? (
        <>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {bars.map((bar, i) => (
              <PressableScale
                key={i}
                accessibilityRole="button"
                accessibilityLabel={caption(bar)}
                accessibilityState={{ selected: i === index }}
                onPress={() => select(i === index ? undefined : i)}
                style={{
                  flex: 1,
                  justifyContent: 'flex-end',
                  height: 120,
                  backgroundColor: colors.surfaceMuted,
                  borderRadius: 8,
                }}
              >
                <View
                  style={{
                    height: bar.value ? Math.max(4, (120 * bar.value) / max) : 0,
                    borderRadius: 8,
                    backgroundColor: i === index ? colors.highlight : colors.accent,
                  }}
                />
              </PressableScale>
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <AppText variant="caption">{short(days[0]!.date)}</AppText>
            <AppText variant="caption">{short(days.at(-1)!.date)}</AppText>
          </View>
          <AppText accessibilityLiveRegion="polite" tone="muted">
            {selected ? caption(selected) : 'Tap a bar for its dates and total.'}
          </AppText>
        </>
      ) : (
        <AppText tone="muted">
          No {{ ...training, ...food }[metric].toLowerCase()} recorded in this range.
        </AppText>
      )}
    </View>
  );
}
function useSelection(initial: Metric) {
  const [metric, set] = useState<Metric>(initial);
  const [muscle, focus] = useState('all');
  return { metric, set, muscle, focus };
}
function Panel({
  days,
  selection,
  nutrition = false,
}: {
  days: Daily[];
  selection: ReturnType<typeof useSelection>;
  nutrition?: boolean;
}) {
  const { metric, set, muscle, focus } = selection;
  const labels = nutrition ? food : training;
  const count = (field: 'sessions' | 'training' | 'food') =>
    days.reduce((sum, d) => sum + d[field], 0);
  return (
    <>
      <SectionHeader title={nutrition ? 'Nutrition' : 'Training'} />
      <AppText tone="muted">
        {nutrition
          ? count('food') + ' of ' + days.length + ' days with food logged'
          : count('sessions') + ' workouts · ' + count('training') + ' days trained'}
      </AppText>
      <ChipGroup
        scrollable
        label={nutrition ? 'Nutrition statistic' : 'Training statistic'}
        selected={[metric]}
        options={Object.entries(labels).map(([value, label]) => ({ value, label }))}
        onToggle={(v) => set(v as Metric)}
      />
      {metric === 'volume' && (
        <ChipGroup
          scrollable
          label="Primary muscle"
          options={[
            { value: 'all', label: 'Overall' },
            ...MUSCLES.map((value) => ({
              value,
              label: value[0]!.toUpperCase() + value.slice(1).replaceAll('_', ' '),
            })),
          ]}
          selected={[muscle]}
          onToggle={focus}
        />
      )}
      <Chart key={metric + muscle} metric={metric} days={days} muscle={muscle} />
      {metric === 'volume' && (
        <AppText variant="caption" tone="muted">
          Weight × reps, excluding warm-ups. A lift counts once overall and once for each primary
          muscle it trains.
        </AppText>
      )}
    </>
  );
}
export function ProgressGraphs() {
  const [range, set] = useState<Range>('7 days');
  const today = useLocalToday();
  const exerciseSelection = useSelection('volume');
  const nutritionSelection = useSelection('kcal');
  const router = useRouter();
  const query = useQuery({
    queryKey: ['workouts', 'progress', dayKey(today), range],
    queryFn: () => progress(getDb(), today, range),
    staleTime: 0,
    gcTime: 60000,
  });
  return (
    <>
      <ChipGroup
        scrollable
        label="Progress period"
        options={ranges.map((value) => ({ value, label: value }))}
        selected={[range]}
        onToggle={(v) => set(v as Range)}
      />
      <QueryState query={query}>
        {(days) => (
          <View key={range} style={{ gap: 12 }}>
            <Panel days={days} selection={exerciseSelection} />
            <ListRow
              title="Muscle activity"
              subtitle="Last 7 days"
              onPress={() => router.push('/muscles')}
            />
            <Panel days={days} selection={nutritionSelection} nutrition />
          </View>
        )}
      </QueryState>
    </>
  );
}
