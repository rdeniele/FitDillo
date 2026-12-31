import { suggest } from './insights';
import type { Muscle } from '@/features/exercises/types';
const move = (id: string, muscle: Muscle, equipmentIds: string[] = []) => ({
  id,
  primaryMuscles: [muscle],
  equipmentIds,
  archivedAt: null,
  isFavorite: false,
});
const catalog = [move('bench', 'chest', ['bar']), move('pushup', 'chest'), move('squat', 'quads')];
const plans = ['bench', 'pushup'].map((exerciseId) => ({
  id: 'push',
  name: 'Push',
  gym: null,
  exerciseId,
}));
it('filters entire routines by equipment and prioritizes lower direct counts', () => {
  const result = suggest(
    catalog,
    plans,
    [{ muscle: 'chest', direct: 2, supporting: 0, endedAt: 10 }],
    null,
    null,
  );
  expect(result.items.map((row) => row.exercise.id)).toEqual(['squat', 'pushup']);
  expect(result.routine).toBeUndefined();
});
it('respects focus and gym', () => {
  const result = suggest(catalog, plans, [], { id: 'home', equipmentIds: ['bar'] }, 'chest');
  expect(result.items.map((row) => row.exercise.id)).toEqual(['bench', 'pushup']);
  expect(result.routine?.id).toBe('push');
});
