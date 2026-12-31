import type { SqlExecutor } from '@/db/types';
import { MUSCLES, type Muscle } from '@/features/exercises/types';

const HOUR = 3600000;
const WEEK = 168 * HOUR;
export const activityBands = ['volume', 'recent', 'rest', 'older'] as const;
export type ActivityBand = (typeof activityBands)[number];
export type MuscleLog = { muscle: Muscle; endedAt: number; direct: number; supporting: number };

export function readMuscleLog(db: SqlExecutor, now: number) {
  return db.all<MuscleLog>(
    `SELECT m.muscle, w.ended_at AS endedAt,
 SUM(m.role='primary') AS direct, SUM(m.role='secondary') AS supporting
 FROM workouts w JOIN workout_exercises we ON we.workout_id=w.id
 JOIN workout_sets s ON s.workout_exercise_id=we.id
 JOIN workout_muscles m ON m.workout_exercise_id=we.id
 WHERE w.status='completed' AND w.ended_at>? AND w.ended_at<=?
 AND s.completed_at IS NOT NULL AND s.set_type!='warmup'
 GROUP BY w.id,m.muscle`,
    [now - WEEK, now],
  );
}

export function muscleActivity(log: MuscleLog[], now: number) {
  const totals = new Map<
    Muscle,
    { direct: number; supporting: number; recentDirect: number; last: number }
  >();
  for (const row of log) {
    const age = now - row.endedAt;
    if (age < 0 || age >= WEEK || !MUSCLES.includes(row.muscle)) continue;
    const entry = totals.get(row.muscle) ?? {
      direct: 0,
      supporting: 0,
      recentDirect: 0,
      last: row.endedAt,
    };
    entry.direct += row.direct;
    entry.supporting += row.supporting;
    if (age < 24 * HOUR) entry.recentDirect += row.direct;
    entry.last = Math.max(entry.last, row.endedAt);
    totals.set(row.muscle, entry);
  }
  return [...totals]
    .map(([muscle, entry]) => {
      const hours = Math.floor((now - entry.last) / HOUR);
      const band: ActivityBand =
        entry.recentDirect >= 8 ? 'volume' : hours < 24 ? 'recent' : hours < 48 ? 'rest' : 'older';
      return { ...entry, muscle, hours, band };
    })
    .sort((a, b) => b.last - a.last || b.direct - a.direct || a.muscle.localeCompare(b.muscle));
}
