import type { Database, SqlExecutor } from '@/db/types';
import { dayKey } from '@/lib/time';

export type PlannedRoutine = { routineId: string; name: string; day: string };
export type LoggedSession = { id: string; name: string; routineId: string | null; endedAt: number };
export type CalendarData = { plans: PlannedRoutine[]; sessions: LoggedSession[] };
export type PlanChange = { date: Date; routineId: string; action: 'once' | 'weekly' | 'remove' };

export function shiftMonth(date: Date, offset: number) {
  const year = date.getFullYear();
  const month = date.getMonth() + offset;
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(last, date.getDate()));
}

export function monthGrid(date: Date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: Math.ceil((days + offset) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, column) => {
      const day = week * 7 + column + 1 - offset;
      return day < 1 || day > days ? null : new Date(year, month, day);
    }),
  );
}

export function dayActivity(data: CalendarData, date: Date) {
  const key = dayKey(date);
  const sessions = data.sessions.filter((s) => dayKey(s.endedAt) === key);
  const completed = new Set(sessions.map((s) => s.routineId));
  const planned = data.plans.filter((p) => p.day === key);
  return { sessions, planned, pending: planned.filter((p) => !completed.has(p.routineId)) };
}

export async function readCalendar(db: SqlExecutor, date: Date): Promise<CalendarData> {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  return readCalendarRange(db, first, shiftMonth(first, 1));
}

export async function readCalendarRange(
  db: SqlExecutor,
  first: Date,
  next: Date,
): Promise<CalendarData> {
  const plans = await db.all<PlannedRoutine>(
    `SELECT p.local_day AS day,p.routine_id AS routineId,r.name
   FROM workout_plans p JOIN routines r ON r.id=p.routine_id
   WHERE p.local_day>=? AND p.local_day<? ORDER BY p.local_day,r.position,r.id`,
    [dayKey(first), dayKey(next)],
  );
  const sessions = await db.all<LoggedSession>(
    `SELECT id,name,routine_id AS routineId,ended_at AS endedAt FROM workouts
   WHERE status='completed' AND ended_at>=? AND ended_at<? ORDER BY ended_at DESC,id`,
    [first.getTime(), next.getTime()],
  );
  return { plans, sessions };
}

export async function changePlan(db: Database, { date, routineId, action }: PlanChange) {
  if (!Number.isFinite(date.getTime())) throw new Error('Invalid calendar date');
  if (action === 'remove') {
    await db.run('DELETE FROM workout_plans WHERE local_day=? AND routine_id=?', [
      dayKey(date),
      routineId,
    ]);
    return;
  }
  await db.transaction(async (tx) => {
    for (let week = 0; week < (action === 'weekly' ? 4 : 1); week++) {
      const occurrence = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7 * week);
      await tx.run(
        `INSERT INTO workout_plans(local_day,routine_id) VALUES (?,?)
        ON CONFLICT(local_day,routine_id) DO NOTHING`,
        [dayKey(occurrence), routineId],
      );
    }
  });
}
