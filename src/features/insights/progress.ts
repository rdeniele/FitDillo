import type { SqlExecutor } from '@/db/types';
import { dayKey } from '@/lib/time';

export const ranges = [
  '3 days',
  '7 days',
  '30 days',
  '60 days',
  '120 days',
  '360 days',
  '1 month',
  '3 months',
  '6 months',
  '1 year',
] as const;
export type Range = (typeof ranges)[number];
export function datesFor(end: Date, range: Range) {
  const n = parseInt(range, 10);
  const y = end.getFullYear(),
    m = end.getMonth(),
    d = end.getDate();
  const months = range === '1 year' ? 12 : n;
  // Through today, exclusive of the same date in the previous calendar period.
  const start = range.endsWith('days')
    ? new Date(y, m, d - n + 1)
    : new Date(y, m - months, Math.min(d, new Date(y, m - months + 1, 0).getDate()) + 1);
  const dates: Date[] = [];
  for (const cursor = start; cursor <= end; cursor.setDate(cursor.getDate() + 1))
    dates.push(new Date(cursor));
  return dates;
}
function empty(date: Date) {
  return {
    date,
    volume: 0,
    sets: 0,
    sessions: 0,
    training: 0,
    food: 0,
    kcal: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    muscles: new Map<string, number>(),
  };
}
export async function progress(db: SqlExecutor, end: Date, range: Range) {
  const days = datesFor(end, range).map(empty);
  const map = new Map(days.map((day) => [dayKey(day.date), day]));
  const start = days[0]!.date;
  const until = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1);
  const lifts = await db.all<{
    id: string;
    ended: number;
    volume: number;
    sets: number;
    muscles: string | null;
  }>(
    `
 SELECT w.id,w.ended_at AS ended,COUNT(s.id) AS sets,
 COALESCE(SUM(CASE WHEN e.tracking_type='weight_reps' THEN s.weight_kg*s.reps ELSE 0 END),0) AS volume,
 (SELECT group_concat(muscle) FROM workout_muscles WHERE workout_exercise_id=e.id AND role='primary') AS muscles
 FROM workouts w LEFT JOIN workout_exercises e ON e.workout_id=w.id
 LEFT JOIN workout_sets s ON s.workout_exercise_id=e.id AND s.completed_at IS NOT NULL AND s.set_type!='warmup'
 WHERE w.status='completed' AND w.ended_at>=? AND w.ended_at<? GROUP BY w.id,e.id`,
    [start.getTime(), until.getTime()],
  );
  const seen = new Set<string>();
  for (const row of lifts) {
    const day = map.get(dayKey(row.ended))!;
    if (!seen.has(row.id)) day.sessions++;
    seen.add(row.id);
    day.training = 1;
    day.volume += row.volume;
    day.sets += row.sets;
    for (const muscle of row.muscles?.split(',') ?? [])
      day.muscles.set(muscle, (day.muscles.get(muscle) ?? 0) + row.volume);
  }
  const meals = await db.all<{
    day: string;
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
  }>(
    `
 SELECT day,
 sum(json_extract(snapshot,'$.food.kcal')*json_extract(snapshot,'$.grams')/100.0) AS kcal,
 sum(json_extract(snapshot,'$.food.protein')*json_extract(snapshot,'$.grams')/100.0) AS protein,
 sum(json_extract(snapshot,'$.food.carbs')*json_extract(snapshot,'$.grams')/100.0) AS carbs,
 sum(json_extract(snapshot,'$.food.fat')*json_extract(snapshot,'$.grams')/100.0) AS fat
 FROM food_log WHERE day BETWEEN ? AND ? GROUP BY day`,
    [dayKey(start), dayKey(end)],
  );
  for (const { day, ...values } of meals) Object.assign(map.get(day)!, values, { food: 1 });
  return days;
}
export type Daily = ReturnType<typeof empty>;
export function buckets(days: Daily[], read: (day: Daily) => number) {
  const width =
    days.length <= 7
      ? 1
      : days.length <= 31
        ? 4
        : days.length <= 62
          ? 7
          : days.length <= 125
            ? 14
            : days.length <= 190
              ? 21
              : 42;
  return Array.from({ length: Math.ceil(days.length / width) }, (_, i) => {
    const part = days.slice(i * width, (i + 1) * width);
    return {
      first: part[0]!.date,
      last: part.at(-1)!.date,
      value: part.reduce((sum, d) => sum + read(d), 0),
    };
  });
}
