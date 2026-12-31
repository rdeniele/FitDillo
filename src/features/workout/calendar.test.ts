import type { Database } from '@/db/types';
import { migrate } from '@/db/migrate';
import { migrations } from '@/db/migrations';
import { dayKey } from '@/lib/time';
import { saveRoutine, deleteRoutine } from '@/features/routines/routineRepo';
import { openEmptyDatabase } from '../../../tests/support/nodeConnection';
import {
  changePlan,
  dayActivity,
  monthGrid,
  readCalendar,
  readCalendarRange,
  shiftMonth,
} from './calendar';
import { deleteWorkout } from './workoutRepo';

const date = new Date(2026, 11, 30);
const routine = { id: 'pull', name: 'Pull', exercises: [], notes: '', environmentId: null };
const plan = { date, routineId: routine.id, action: 'weekly' } as const;
describe('local workout calendar', () => {
  let db: Database;
  beforeEach(async () => {
    db = await openEmptyDatabase();
    await migrate(db, migrations.slice(0, 4));
    await saveRoutine(db, routine);
    await migrate(db, migrations);
  });
  afterEach(() => db.close());

  it('handles leap years, six-row months and shorter months', () => {
    expect(dayKey(shiftMonth(new Date(2024, 0, 31), 1))).toBe('2024-02-29');
    expect(monthGrid(new Date(2026, 2, 1))).toHaveLength(6);
    expect(monthGrid(new Date(2026, 2, 1))[0]?.[6]?.getDate()).toBe(1);
    expect(
      monthGrid(new Date(2024, 1, 1))
        .flat()
        .filter(Boolean),
    ).toHaveLength(29);
  });
  it('includes both months in the current week but excludes the next Monday', async () => {
    await changePlan(db, plan);
    await changePlan(db, { ...plan, date: new Date(2027, 0, 3), action: 'once' });
    await changePlan(db, { ...plan, date: new Date(2027, 0, 4), action: 'once' });
    const week = await readCalendarRange(db, new Date(2026, 11, 28), new Date(2027, 0, 4));
    expect(week.plans.map((p) => p.day)).toEqual(['2026-12-30', '2027-01-03']);
  });
  it('schedules across a year boundary and removes just the chosen occurrence', async () => {
    await changePlan(db, plan);
    await changePlan(db, plan);
    const january = shiftMonth(date, 1);
    expect((await readCalendar(db, date)).plans.map((p) => p.day)).toEqual(['2026-12-30']);
    expect((await readCalendar(db, january)).plans.map((p) => p.day)).toEqual([
      '2027-01-06',
      '2027-01-13',
      '2027-01-20',
    ]);
    await changePlan(db, { ...plan, date: new Date(2027, 0, 13), action: 'remove' });
    expect((await readCalendar(db, january)).plans.map((p) => p.day)).toEqual([
      '2027-01-06',
      '2027-01-20',
    ]);
  });
  it('rolls back every occurrence if a weekly write fails', async () => {
    await db.exec(
      "CREATE TRIGGER fail_plan BEFORE INSERT ON workout_plans WHEN NEW.local_day='2027-01-13' BEGIN SELECT RAISE(ABORT,'failed'); END;",
    );
    await expect(changePlan(db, plan)).rejects.toThrow();
    expect(await db.all('SELECT * FROM workout_plans')).toEqual([]);
  });
  it('matches only completed routines on their local finish date and restores the plan on deletion', async () => {
    await changePlan(db, { ...plan, action: 'once' });
    await saveRoutine(db, { ...routine, id: 'push', name: 'Push' });
    await changePlan(db, { ...plan, routineId: 'push', action: 'once' });
    await db.run(
      "INSERT INTO workouts(id,name,routine_id,status,started_at,created_at,updated_at) VALUES ('a','Pull','pull','active',?,0,0)",
      [date.getTime() - 60000],
    );
    const activity = async () => dayActivity(await readCalendar(db, date), date);
    expect((await activity()).pending).toHaveLength(2);
    await db.run("UPDATE workouts SET status='completed',ended_at=? WHERE id='a'", [
      date.getTime(),
    ]);
    expect((await activity()).pending.map((p) => p.name)).toEqual(['Push']);
    await deleteWorkout(db, 'a');
    expect((await activity()).pending).toHaveLength(2);
  });
  it('follows renamed routines and removes orphan plans without deleting saved sessions', async () => {
    await changePlan(db, plan);
    await saveRoutine(db, { ...routine, name: 'Back' });
    expect((await readCalendar(db, date)).plans[0]?.name).toBe('Back');
    await db.run(
      "INSERT INTO workouts(id,name,routine_id,status,started_at,ended_at,created_at,updated_at) VALUES ('a','Pull','pull','completed',?,?,0,0)",
      [date.getTime(), date.getTime() + 60000],
    );
    await deleteRoutine(db, routine.id);
    const result = await readCalendar(db, date);
    expect(result.plans).toEqual([]);
    expect(result.sessions[0]).toMatchObject({ name: 'Pull', routineId: null });
  });
});
