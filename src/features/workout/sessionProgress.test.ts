import { addExercise, createWorkout, toggleSetCompleted, updateSet } from './engine';
import { sessionProgress } from './sessionProgress';

const empty = createWorkout({ name: 'Push', environmentId: null, now: 10 });
const push = addExercise(empty, { id: 'push', name: 'Push-up', trackingType: 'reps_only' });
const both = addExercise(push, { id: 'dip', name: 'Dip', trackingType: 'reps_only' }, 2);

it('distinguishes an empty workout from one with every set complete', () => {
  expect(sessionProgress(empty)).toEqual({ total: 0, completed: 0, current: 'Add an exercise' });
  const first = push.exercises[0]!;
  const id = first.sets[0]!.id;
  const draft = updateSet(push, first.id, id, { reps: 8 });
  expect(sessionProgress(draft)).toEqual({ total: 1, completed: 0, current: 'Push-up' });
  const done = toggleSetCompleted(draft, first.id, id, 100).workout;
  expect(sessionProgress(done)).toEqual({ total: 1, completed: 1, current: 'All sets complete' });
});

it('tracks an out-of-order block while in progress and returns to the next incomplete exercise', () => {
  const block = both.exercises[1]!;
  let workout = both;
  for (const [index, set] of block.sets.entries()) {
    workout = updateSet(workout, block.id, set.id, { reps: 4 });
    workout = toggleSetCompleted(workout, block.id, set.id, 110 + index).workout;
    expect(sessionProgress(workout)).toEqual({
      total: 3,
      completed: index + 1,
      current: index === 0 ? 'Dip' : 'Push-up',
    });
  }
});
