import type { Plan } from './plan';
import type { WorkoutSummary } from '../workout/types';
import { dayKey } from '@/lib/time';

export function trainingToday(today: Date, plan: Plan | undefined, history: WorkoutSummary[]) {
  const done = history.find((w) => dayKey(w.endedAt) === dayKey(today));
  const session = plan?.sessions.find((s) => s.day === (today.getDay() + 6) % 7);
  const suggestion = !done && session?.exercises.length ? session : undefined;
  return { done, suggestion, rest: !!plan && !done && !suggestion };
}
