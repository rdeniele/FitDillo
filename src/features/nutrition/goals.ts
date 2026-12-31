import { parseDecimal } from '@/lib/units';
import { z } from 'zod';

export const goalsKey = 'nutrition.dailyGoals';
const optionalGoal = z.string().refine((s) => s === '' || (parseDecimal(s) ?? 0) > 0);
const goals = z.object({
  kcal: optionalGoal.default(''),
  protein: optionalGoal.default(''),
  carbs: optionalGoal.default(''),
  fat: optionalGoal.default(''),
  waterMl: optionalGoal
    .refine(
      (s) => s === '' || (Number.isInteger(parseDecimal(s)) && Number(s.replace(',', '.')) <= 5000),
    )
    .default(''),
});
export type GoalValues = z.infer<typeof goals>;
export type Targets = Partial<Record<keyof GoalValues, number>>;
export function readGoals(value?: string) {
  try {
    return goals.parse(JSON.parse(value ?? '{}'));
  } catch {
    return goals.parse({});
  }
}
export function validGoals(kcal: string, protein: string, extras: Partial<GoalValues> = {}) {
  return goals.safeParse({ ...extras, kcal, protein }).success;
}
export function targetsFor(saved: GoalValues, plan?: Targets): Targets {
  const active: Targets = {};
  for (const key of Object.keys(saved) as (keyof GoalValues)[]) {
    const target = parseDecimal(saved[key]) ?? plan?.[key];
    if (target && Number.isFinite(target) && target > 0) active[key] = target;
  }
  return active;
}

export const waterKey = (date: string) => 'nutrition.water.' + date;
const log = z.array(z.number().int().positive().max(2000));
export function readWater(value?: string): number[] | null {
  try {
    return log.parse(JSON.parse(value ?? '[]'));
  } catch {
    return null;
  }
}
export function waterTotal(entries: number[]) {
  return entries.reduce((sum, ml) => sum + ml, 0);
}
export function changeWater(value: string | undefined, amount: number | 'undo') {
  const entries = readWater(value);
  if (!entries) throw Error('Unreadable water log');
  return amount === 'undo' ? entries.slice(0, -1) : log.parse([...entries, amount]);
}
export function loggedRun(days: readonly boolean[]) {
  const gap = days.indexOf(false);
  return gap < 0 ? days.length : gap;
}
