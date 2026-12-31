import { newId } from '@/lib/id';
import { newRoutineExercise } from '../routines/routineRepo';
import type { Routine } from '../routines/types';
import { weekdays, type Plan } from './plan';

export function toRoutine(
  session: Plan['sessions'][number],
  environmentId: string | null,
): Routine {
  if (!session.exercises.length) throw Error('Recovery day');
  return {
    id: newId(),
    name: weekdays[session.day] + ' · ' + session.title,
    environmentId,
    notes: 'Start with an easy warm-up. Stop if you feel pain.',
    exercises: session.exercises.map((e) => {
      const block = newRoutineExercise(e, e.sets);
      return {
        ...block,
        restSeconds: e.rest,
        notes: e.min === null ? e.target : '',
        sets: block.sets.map((s) => ({ ...s, repsMin: e.min, repsMax: e.max })),
      };
    }),
  };
}
