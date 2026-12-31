import type { SqlExecutor } from '@/db/types';
import { dayKey, formatClock, formatDay, weekDays } from '@/lib/time';
import { fromKg, formatNumber, formatWeight, type WeightUnit } from '@/lib/units';
import type { Workout } from '../workout/types';
import type { WorkoutRecord } from '../workout/workoutRepo';
import { elapsedMs, workoutVolumeKg } from '../workout/engine';
import { entries, total } from '../nutrition/log';
import { readWater, waterTotal, waterKey, type Targets } from '../nutrition/goals';
import { getSetting } from '../settings/settingsRepo';

export type Metric = { label: string; value: string; fraction?: number };
export type CardData = {
  title: string;
  date: string;
  kind: 'Workout' | 'Check-in';
  stats: Metric[];
  muscles?: string[];
};
export async function musclesFor(db: SqlExecutor, id: string) {
  const rows = await db.all<{ muscle: string }>(
    `SELECT DISTINCT wm.muscle FROM workout_muscles wm JOIN workout_exercises e ON wm.workout_exercise_id=e.id WHERE e.workout_id=? AND wm.role='primary' AND EXISTS (SELECT 1 FROM workout_sets s WHERE s.workout_exercise_id=e.id AND s.completed_at IS NOT NULL) ORDER BY wm.muscle`,
    [id],
  );
  return rows.map(({ muscle }) => muscle[0]!.toUpperCase() + muscle.slice(1).replaceAll('_', ' '));
}
export function workoutCard(
  w: Workout,
  records: WorkoutRecord[],
  unit: WeightUnit,
  muscles: string[],
): CardData {
  const end = w.endedAt ?? w.startedAt;
  const blocks = w.exercises
    .map((e) => e.sets.filter((s) => s.completedAt !== null))
    .filter((b) => b.length);
  const sets = blocks.flat();
  const volume = workoutVolumeKg(w);
  const stats: Metric[] = [
    { label: 'Duration', value: formatClock(elapsedMs(w, end)) },
    { label: 'Exercises', value: String(blocks.length) },
    { label: 'Sets', value: String(sets.length) },
    { label: 'Reps', value: String(sets.reduce((n, s) => n + (s.reps ?? 0), 0)) },
    { label: 'Working volume', value: formatWeight(volume, unit) },
    { label: 'New records', value: String(records.filter((r) => r.previousValue !== null).length) },
  ];
  return { title: w.name, date: formatDay(end, true), kind: 'Workout', stats, muscles };
}
function relative(d: Date, offset: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset);
}
export function consistency(date: Date, times: number[]) {
  const days = new Set(times.map((t) => dayKey(t)));
  let streak = 0;
  while (days.has(dayKey(relative(date, -streak)))) streak++;
  const week = weekDays(date).filter((day) => day <= date && days.has(dayKey(day))).length;
  return { week, streak };
}
export async function checkinCard(
  db: SqlExecutor,
  day: string,
  unit: WeightUnit,
  trainingGoal: number,
  targets: Targets,
): Promise<CardData> {
  const date = new Date(day + 'T00:00:00'),
    end = relative(date, 1).getTime(),
    since = relative(date, -6).getTime();
  const weights = await db.all<{ day: string; weight: number }>(
    'SELECT day,weight FROM checkins WHERE day<=? AND weight IS NOT NULL ORDER BY day DESC LIMIT 2',
    [day],
  );
  const times = await db.all<{ ended_at: number }>(
    "SELECT ended_at FROM workouts WHERE status='completed' AND ended_at<? ORDER BY ended_at DESC",
    [end],
  );
  const { week, streak } = consistency(
    date,
    times.map((t) => t.ended_at),
  );
  const records = await db.first<{ count: number; gain: number | null }>(
    `SELECT count(*) AS count, max(CASE WHEN kind='max_weight' THEN value-previous_value END) AS gain FROM personal_records WHERE previous_value IS NOT NULL AND achieved_at>=? AND achieved_at<?`,
    [since, end],
  );
  const food = await entries(db, day);
  const water = readWater((await getSetting(db, waterKey(day))) ?? undefined);
  const stats: Metric[] = [];
  const [latest, prior] = weights;
  if (latest) {
    stats.push({
      label: latest.day === day ? 'Weight' : 'Last weight',
      value: formatWeight(latest.weight, unit),
    });
    if (prior && latest.day === day) {
      const diff = fromKg(latest.weight - prior.weight, unit);
      stats.push({
        label: 'Weight change',
        value: (diff > 0 ? '+' : '') + formatNumber(diff, 2) + ' ' + unit,
      });
    }
  }
  stats.push(
    { label: 'Workouts to date', value: String(times.length) },
    { label: 'Training streak', value: streak + (streak === 1 ? ' day' : ' days') },
    {
      label: 'Days this week',
      value: trainingGoal ? week + ' / ' + trainingGoal : String(week),
      fraction: trainingGoal ? week / trainingGoal : undefined,
    },
    { label: 'Records · 7 days', value: String(records?.count ?? 0) },
  );
  if (records?.gain)
    stats.push({ label: 'Best lift gain · 7d', value: '+' + formatWeight(records.gain, unit) });
  const amount = total(food);
  function daily(label: string, value: number, target?: number) {
    stats.push({
      label,
      value: Math.round(value) + (target ? ' / ' + Math.round(target) : ''),
      fraction: target ? value / target : undefined,
    });
  }
  if (food.length) {
    daily('Energy · kcal', amount.kcal, targets.kcal);
    daily('Protein · g', amount.protein, targets.protein);
  }
  if (water?.length) daily('Water · ml', waterTotal(water), targets.waterMl);
  return { title: 'My check-in', kind: 'Check-in', date: formatDay(date, true), stats };
}
