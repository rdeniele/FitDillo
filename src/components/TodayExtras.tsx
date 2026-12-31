import { useQuery } from '@tanstack/react-query';
import { getDb } from '@/db/client';
import { router } from 'expo-router';
import { View } from 'react-native';
import { AppText, PressableScale, ErrorState, LoadingState, ListRow } from '@/components/ui';
import { Meter, Reveal } from '@/components/ui/Feedback';
import {
  ScalesIcon,
  BarbellIcon,
  ForkKnifeIcon,
  CheckIcon,
  type Icon,
} from '@/components/ui/icons';
import { DropIcon } from 'phosphor-react-native/src/icons/Drop';
import { useTheme } from '@/design/theme';
import { depth, radius } from '@/design/tokens';
import { useSettingsStore, useVisibleTabs } from '@/features/settings/settingsStore';
import { useTrackingToday } from '@/features/nutrition/day';
import { useFoodLog } from '@/features/nutrition/hooks';
import { total } from '@/features/nutrition/log';
import {
  goalsKey,
  readGoals,
  readWater,
  targetsFor,
  waterKey,
  waterTotal,
} from '@/features/nutrition/goals';
import { useAcceptedPlan } from '@/features/fitness/store';
import { useCheckins } from '@/features/checkins/hooks';
import { dayKey, weekDays } from '@/lib/time';
import { FastingSummary } from './nutrition/Fasting';
import { CountUp } from './ui/CountUp';

function Tile({
  label,
  icon: Icon,
  value,
  target,
  unit,
  detail,
}: {
  label: string;
  icon: Icon;
  value: number;
  target?: number;
  unit: string;
  detail?: string;
}) {
  const { colors } = useTheme();
  const reached = target !== undefined && value >= target;
  return (
    <PressableScale
      accessibilityLabel={
        label +
        ', ' +
        value +
        (target ? ' of ' + target : '') +
        ' ' +
        unit +
        (detail ? ', ' + detail : '') +
        '. Open Nutrition'
      }
      onPress={() => router.navigate('/food')}
      style={{
        ...depth.raised,
        flexBasis: 132,
        flexGrow: 1,
        padding: 16,
        gap: 8,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.xl,
        backgroundColor: colors.glass,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon size={20} color={colors.accent} weight="fill" />
        <AppText variant="labelStrong" style={{ flex: 1 }}>
          {label}
        </AppText>
        {reached && <CheckIcon color={colors.accent} size={20} weight="bold" />}
      </View>
      <CountUp value={value} />
      <AppText tone="muted" variant="caption">
        {target ? 'of ' + target + ' ' : ''}
        {unit}
      </AppText>
      {target ? <Meter label={label} fraction={value / target} /> : null}
      {detail && (
        <AppText variant="caption" tone="muted">
          {detail}
        </AppText>
      )}
    </PressableScale>
  );
}
function Meals() {
  const date = dayKey(useTrackingToday());
  const { query } = useFoodLog(date);
  const plan = useAcceptedPlan();
  const targets = targetsFor(
    readGoals(useSettingsStore((s) => s.settings[goalsKey])),
    plan?.nutrition,
  );
  const log = readWater(useSettingsStore((s) => s.settings[waterKey(date)]));
  if (query.isPending) return <LoadingState label="Reading your meals" />;
  if (query.isError)
    return <ErrorState message="Meals unavailable" onRetry={() => void query.refetch()} />;
  const intake = total(query.data);
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <Tile
          label="Energy"
          icon={ForkKnifeIcon}
          value={Math.round(intake.kcal)}
          target={targets.kcal}
          unit="kcal"
          detail={
            Math.round(intake.protein) +
            (targets.protein ? ' / ' + targets.protein : '') +
            ' g protein'
          }
        />
        {log ? (
          <Tile
            label="Water"
            icon={DropIcon}
            value={waterTotal(log)}
            target={targets.waterMl}
            unit="ml"
            detail={log.length === 1 ? '1 drink' : log.length + ' drinks'}
          />
        ) : (
          <ErrorState message="Water log unavailable" />
        )}
      </View>
      <FastingSummary />
    </>
  );
}
export function TodayExtras({ date, onProgress }: { date: Date; onProgress?: () => void }) {
  const { colors } = useTheme();
  const first = weekDays(date)[0]!.getTime();
  const until = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
  const week = useQuery({
    queryKey: ['workouts', 'training-days', first, until],
    queryFn: async () => {
      const rows = await getDb().all<{ ended_at: number }>(
        "SELECT ended_at FROM workouts WHERE status='completed' AND ended_at>=? AND ended_at<?",
        [first, until],
      );
      return new Set(rows.map((w) => dayKey(w.ended_at))).size;
    },
  });
  const food = useVisibleTabs().split(',').includes('food');
  const { query } = useCheckins();
  const logged = query.data?.some((s) => s.day === dayKey(date));
  return (
    <>
      {food && <Meals />}
      <Reveal delay={40}>
        {week.data !== undefined && (
          <ListRow
            leading={<BarbellIcon size={24} color={colors.accent} />}
            title="This week"
            testID="today-progress"
            subtitle={week.data + (week.data === 1 ? ' day' : ' days') + ' trained'}
            onPress={onProgress ?? (() => router.push('/fitness-plan?tab=progress'))}
          />
        )}
      </Reveal>
      <Reveal delay={80}>
        {query.isError ? (
          <ErrorState message="Check-ins unavailable" onRetry={() => void query.refetch()} />
        ) : (
          <ListRow
            leading={
              logged ? (
                <CheckIcon weight="bold" size={24} color={colors.accent} />
              ) : (
                <ScalesIcon size={24} color={colors.accent} />
              )
            }
            title={logged ? 'Check-in saved' : 'Progress check-in'}
            subtitle={
              query.isPending
                ? 'Loading…'
                : logged
                  ? 'View today’s measurements or photo'
                  : 'Optional · Add a measurement or photo'
            }
            onPress={() => router.push('/check-ins')}
          />
        )}
      </Reveal>
    </>
  );
}
