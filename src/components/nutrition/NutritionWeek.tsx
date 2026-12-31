import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { readWater, waterTotal, waterKey, loggedRun } from '@/features/nutrition/goals';
import { LogoMark } from '@/components/brand/Logo';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { AppText, Chip, PressableScale, QueryState } from '@/components/ui';
import { Reveal } from '@/components/ui/Feedback';
import { useTheme } from '@/design/theme';
import { radius, spacing, touchTarget } from '@/design/tokens';
import { useWeeklyNutrition } from '@/features/nutrition/hooks';
import { keys, type total } from '@/features/nutrition/log';
import { hapticTick } from '@/lib/haptics';
import { dayKey, formatDay } from '@/lib/time';
import { formatNumber } from '@/lib/units';

const allMetrics = [...keys, 'water'] as const;
type Metric = (typeof allMetrics)[number];
type Totals = ReturnType<typeof total>;
const labels = {
  kcal: 'Energy',
  protein: 'Protein',
  carbs: 'Carbs',
  fat: 'Fat',
  fiber: 'Fiber',
  water: 'Water',
};

function amount(totals: Totals | null, metric: Metric, water?: number | null) {
  if (metric === 'water') return water ?? null;
  if (!totals || (metric === 'fiber' && totals.fiberUnknown)) return null;
  return totals[metric];
}

function reading(value: number, metric: Metric) {
  return formatNumber(value, 1) + (metric === 'kcal' ? ' kcal' : metric === 'water' ? ' ml' : ' g');
}

function summary(totals: Totals) {
  return keys
    .map((metric) => {
      const value = amount(totals, metric);
      const name = metric === 'kcal' ? '' : labels[metric] + ' ';
      return name + (value === null ? 'incomplete' : reading(value, metric));
    })
    .join(' · ');
}

function Bar({ fraction }: { fraction: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  return (
    <Animated.View
      style={{
        transformOrigin: 'center bottom',
        ...(reduced
          ? {}
          : {
              animationName: {
                from: { transform: [{ scaleY: 0 }] },
                to: { transform: [{ scaleY: 1 }] },
              },
              animationDuration: 320,
              animationTimingFunction: 'ease-out' as const,
            }),
      }}
    >
      <Animated.View
        style={{
          ...styles.track,
          backgroundColor: colors.accent,
          transformOrigin: 'center bottom',
          transform: [{ scaleY: fraction }],
          transitionProperty: 'transform',
          transitionDuration: reduced ? 0 : 320,
          transitionTimingFunction: 'ease-out',
        }}
      />
    </Animated.View>
  );
}

export function NutritionWeek({ day }: { day: Date }) {
  const query = useWeeklyNutrition(day);
  const { colors } = useTheme();
  const logs = useSettingsStore(
    useShallow((s) => query.data?.daily.map((d) => s.settings[waterKey(dayKey(d.date))]) ?? []),
  );
  const [chosen, select] = useState<Metric>();
  const [selection, setSelection] = useState<{ end: string; date: string }>();
  const end = dayKey(day);
  const selected = selection?.end === end ? selection.date : end;
  return (
    <QueryState query={query}>
      {({ daily, count, average }) => {
        const days = daily.map(({ date, amounts }, i) => {
          const drinks = readWater(logs[i]);
          return { date, amounts, water: drinks?.length ? waterTotal(drinks) : null };
        });
        const drinks = days.flatMap((d) => (d.water === null ? [] : [d.water]));
        const run = loggedRun(days.map((d) => !!d.amounts || d.water !== null));
        const metric = chosen ?? (count ? 'kcal' : 'water');
        const peak = Math.max(
          ...days.map(({ amounts, water }) => amount(amounts, metric, water) ?? 0),
        );
        const mean = amount(
          average,
          metric,
          drinks.length ? waterTotal(drinks) / drinks.length : null,
        );
        const detail = days.find((entry) => dayKey(entry.date) === selected);
        return (
          <View style={styles.section}>
            <View style={styles.heading}>
              <AppText variant="heading" accessibilityRole="header">
                Last 7 days
              </AppText>
              <AppText variant="label" tone="muted">
                {metric === 'water' ? drinks.length : count} of 7 logged
              </AppText>
            </View>
            {run > 1 && (
              <Reveal key={run} kind="success">
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <LogoMark size={36} />
                  <AppText style={{ flex: 1 }} tone="accent" variant="labelStrong">
                    {run === 7 ? 'Full week logged' : run + ' days in a row'} · food or water
                  </AppText>
                </View>
              </Reveal>
            )}
            {count === 0 && !drinks.length ? (
              <AppText tone="muted">Log food or water to see your daily chart.</AppText>
            ) : (
              <>
                <View style={styles.filters}>
                  {allMetrics.map((key) => (
                    <Chip
                      key={key}
                      label={labels[key]}
                      selected={metric === key}
                      onPress={() => {
                        if (key !== metric) {
                          select(key);
                          hapticTick();
                        }
                      }}
                    />
                  ))}
                </View>
                <AppText variant="bodyStrong" accessibilityLiveRegion="polite">
                  {mean === null
                    ? metric === 'water'
                      ? 'No water logged'
                      : count === 0
                        ? 'No meals logged'
                        : 'Fiber data incomplete'
                    : reading(mean, metric) + ' per logged day'}
                </AppText>
                <ScrollView horizontal contentContainerStyle={styles.columns}>
                  {days
                    .slice()
                    .reverse()
                    .map(({ date, amounts, water }) => {
                      const id = dayKey(date);
                      const active = id === selected;
                      const value = amount(amounts, metric, water);
                      const missing = metric !== 'water' && amounts ? 'Incomplete' : 'No entries';
                      const label = value === null ? missing : reading(value, metric);
                      return (
                        <PressableScale
                          key={id}
                          style={[
                            styles.column,
                            active && { backgroundColor: colors.surfaceMuted },
                          ]}
                          accessibilityLabel={
                            formatDay(date, true) + ', ' + labels[metric] + ', ' + label
                          }
                          accessibilityState={{ selected: active }}
                          accessibilityHint="Show all nutrients for this day"
                          onPress={() => {
                            if (!active) hapticTick();
                            setSelection({ end, date: id });
                          }}
                        >
                          <AppText variant="caption" tabular tone={active ? 'accent' : 'muted'}>
                            {value === null
                              ? metric !== 'water' && amounts
                                ? '?'
                                : '—'
                              : formatNumber(value, metric === 'kcal' ? 0 : 1)}
                          </AppText>
                          <View style={[styles.track, { backgroundColor: colors.border }]}>
                            {value !== null && <Bar fraction={peak > 0 ? value / peak : 0} />}
                          </View>
                          <AppText
                            variant={active ? 'labelStrong' : 'label'}
                            tone={active ? 'accent' : 'muted'}
                          >
                            {formatDay(date).split(',')[0]}
                          </AppText>
                          <View
                            style={[
                              styles.marker,
                              { backgroundColor: active ? colors.accent : 'transparent' },
                            ]}
                          />
                        </PressableScale>
                      );
                    })}
                </ScrollView>
                {detail && (
                  <Reveal key={selected}>
                    <AppText variant="labelStrong">{formatDay(detail.date, true)}</AppText>
                    <AppText tone="muted" accessibilityLiveRegion="polite">
                      {detail.amounts ? summary(detail.amounts) : 'No meals'}
                      {detail.water !== null
                        ? ' · ' + reading(detail.water, 'water') + ' water'
                        : ''}
                    </AppText>
                  </Reveal>
                )}
                <AppText variant="caption" tone="muted">
                  Tap a day for details. A dash means no entries. Averages include partial days.
                  {metric === 'fiber' && mean === null
                    ? ' A question mark means missing fiber data.'
                    : ''}
                </AppText>
              </>
            )}
          </View>
        );
      }}
    </QueryState>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  filters: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  columns: { flexGrow: 1 },
  column: {
    minWidth: touchTarget,
    alignItems: 'center',
    flexGrow: 1,
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  track: { height: 96, width: 20, borderRadius: radius.sm, overflow: 'hidden' },
  marker: { width: 18, height: 3, borderRadius: radius.full },
});
