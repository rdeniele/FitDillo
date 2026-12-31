import type { Database } from '@/db/types';
import { saveEnvironment, deleteEnvironment } from '@/features/environments/environmentRepo';
import {
  archiveCustomExercise,
  saveCustomExercise,
  seedReferenceData,
} from '@/features/exercises/exerciseRepo';

import { openTestDatabase } from '../../../tests/support/nodeConnection';
import {
  isRoutineSavable,
  moveRoutineExercise,
  nextSetType,
  removeRoutineExercise,
  replaceRoutineExercise,
  setRoutineRepRange,
  setRoutineSetCount,
  updateRoutineSet,
} from './draft';
import {
  deleteRoutine,
  duplicateRoutine,
  getRoutine,
  listRoutines,
  newRoutineExercise,
  saveRoutine,
} from './routineRepo';
import { describeRoutineSets, type Routine } from './types';

const bench = {
  id: 'barbell_bench_press',
  name: 'Barbell bench press',
  trackingType: 'weight_reps' as const,
};
const plank = { id: 'forearm_plank', name: 'Forearm plank', trackingType: 'duration' as const };

function pushDay(): Routine {
  return {
    id: 'routine-push',
    name: 'Push day',
    notes: 'Warm up shoulders first',
    environmentId: null,
    exercises: [newRoutineExercise(bench), newRoutineExercise(plank, 2)],
  };
}

describe('routine draft edits', () => {
  it('swaps a movement in place and clears incompatible targets', () => {
    const plan = pushDay();
    const original = plan.exercises[0]!;
    original.sets[0]!.weightKg = 60;
    original.sets[0]!.repsMin = 8;
    const changed = replaceRoutineExercise(plan, original.id, plank);
    expect(changed.exercises[0]?.sets[0]).toMatchObject({ weightKg: null, repsMin: null });
    expect(changed.exercises[0]?.id).toBe(original.id);
    expect(changed.exercises[1]).toBe(plan.exercises[1]);
    expect(original.sets[0]?.weightKg).toBe(60);
  });
  it('grows by repeating the last working set and shrinks from the end', () => {
    let routine = pushDay();
    const benchId = routine.exercises[0]!.id;
    routine = setRoutineRepRange(routine, benchId, 8, 12);
    routine = updateRoutineSet(routine, benchId, routine.exercises[0]!.sets[2]!.id, {
      weightKg: 60,
    });

    routine = setRoutineSetCount(routine, benchId, 5);
    expect(routine.exercises[0]!.sets).toHaveLength(5);
    expect(routine.exercises[0]!.sets[4]).toMatchObject({ repsMin: 8, repsMax: 12, weightKg: 60 });
    expect(new Set(routine.exercises[0]!.sets.map((set) => set.id)).size).toBe(5);

    routine = setRoutineSetCount(routine, benchId, 2);
    expect(routine.exercises[0]!.sets).toHaveLength(2);
  });

  it('never goes below one set or above the limit', () => {
    const routine = pushDay();
    const benchId = routine.exercises[0]!.id;
    expect(setRoutineSetCount(routine, benchId, 0).exercises[0]!.sets).toHaveLength(1);
    expect(setRoutineSetCount(routine, benchId, 999).exercises[0]!.sets).toHaveLength(20);
  });

  it('does not copy a warm-up when adding sets after one', () => {
    let routine = pushDay();
    const benchId = routine.exercises[0]!.id;
    routine = setRoutineSetCount(routine, benchId, 1);
    routine = updateRoutineSet(routine, benchId, routine.exercises[0]!.sets[0]!.id, {
      setType: 'warmup',
    });
    routine = setRoutineSetCount(routine, benchId, 2);
    expect(routine.exercises[0]!.sets.map((set) => set.setType)).toEqual(['warmup', 'normal']);
  });

  it('puts a reversed rep range the right way round', () => {
    const routine = pushDay();
    const benchId = routine.exercises[0]!.id;
    const ranged = setRoutineRepRange(routine, benchId, 12, 8);
    expect(ranged.exercises[0]!.sets.every((set) => set.repsMin === 8 && set.repsMax === 12)).toBe(
      true,
    );
  });

  it('reorders and removes exercises', () => {
    const routine = pushDay();
    const [first, second] = routine.exercises;
    const moved = moveRoutineExercise(routine, second!.id, -1);
    expect(moved.exercises.map((exercise) => exercise.exerciseName)).toEqual([
      'Forearm plank',
      'Barbell bench press',
    ]);
    expect(moveRoutineExercise(routine, first!.id, -1)).toBe(routine);
    expect(removeRoutineExercise(routine, first!.id).exercises).toHaveLength(1);
  });

  it('cycles through set types', () => {
    expect(nextSetType('normal')).toBe('warmup');
    expect(nextSetType('failure')).toBe('normal');
  });

  it('needs a name and an exercise before it can be saved', () => {
    const routine = pushDay();
    expect(isRoutineSavable(routine)).toBe(true);
    expect(isRoutineSavable({ ...routine, name: '   ' })).toBe(false);
    expect(isRoutineSavable({ ...routine, exercises: [] })).toBe(false);
  });

  it('describes its sets in a line', () => {
    const routine = setRoutineRepRange(pushDay(), pushDay().exercises[0]!.id, null, null);
    expect(describeRoutineSets(routine.exercises[0]!.sets)).toBe('3 sets');
    const sets = pushDay().exercises[0]!.sets.map((set) => ({ ...set, repsMin: 8, repsMax: 12 }));
    expect(describeRoutineSets(sets)).toBe('3 sets · 8–12 reps');
    expect(
      describeRoutineSets(sets.slice(0, 1).map((set) => ({ ...set, repsMin: 5, repsMax: 5 }))),
    ).toBe('1 set · 5 reps');
  });
});

describe('routine storage', () => {
  let db: Database;
  beforeEach(async () => {
    db = await openTestDatabase();
    await seedReferenceData(db);
  });
  afterEach(() => db.close());

  it('saves and reloads a routine with its order, sets and targets', async () => {
    let routine = pushDay();
    const benchId = routine.exercises[0]!.id;
    routine = setRoutineRepRange(routine, benchId, 6, 10);
    routine = {
      ...routine,
      exercises: routine.exercises.map((e, i) => (i === 0 ? { ...e, restSeconds: 150 } : e)),
    };
    await saveRoutine(db, routine);

    expect(await getRoutine(db, routine.id)).toEqual(routine);
    expect(await listRoutines(db)).toEqual([
      {
        id: 'routine-push',
        name: 'Push day',
        exerciseNames: ['Barbell bench press', 'Forearm plank'],
        setCount: 5,
      },
    ]);
  });

  it('replaces the contents when saved again', async () => {
    const routine = pushDay();
    await saveRoutine(db, routine);
    const edited = removeRoutineExercise({ ...routine, name: 'Push A' }, routine.exercises[1]!.id);
    await saveRoutine(db, edited);

    expect(await getRoutine(db, routine.id)).toEqual(edited);
    const orphans = await db.all(
      'SELECT id FROM routine_sets WHERE routine_exercise_id NOT IN (SELECT id FROM routine_exercises)',
    );
    expect(orphans).toEqual([]);
  });

  it('duplicates into an independent copy', async () => {
    const routine = pushDay();
    await saveRoutine(db, routine);
    const copyId = await duplicateRoutine(db, routine.id);
    const copy = await getRoutine(db, copyId!);

    expect(copy?.name).toBe('Push day copy');
    expect(copy?.exercises.map((exercise) => exercise.exerciseId)).toEqual(
      routine.exercises.map((exercise) => exercise.exerciseId),
    );
    await deleteRoutine(db, routine.id);
    expect((await getRoutine(db, copyId!))?.exercises).toHaveLength(2);
    expect(await duplicateRoutine(db, 'missing')).toBeNull();
  });

  it('survives its environment being deleted', async () => {
    const environmentId = await saveEnvironment(db, {
      name: 'Garage',
      kind: 'home',
      equipmentIds: ['barbell'],
    });
    await saveRoutine(db, { ...pushDay(), environmentId });
    await deleteEnvironment(db, environmentId);
    expect(await getRoutine(db, 'routine-push')).toMatchObject({
      name: 'Push day',
      environmentId: null,
    });
  });

  it('still loads when one of its custom exercises has been archived', async () => {
    const customId = await saveCustomExercise(db, {
      name: 'Sled push',
      trackingType: 'weight_reps',
      primaryMuscles: ['quads'],
      equipmentIds: [],
      instructions: '',
    });
    const routine: Routine = {
      ...pushDay(),
      exercises: [
        newRoutineExercise({ id: customId, name: 'Sled push', trackingType: 'weight_reps' }),
      ],
    };
    await saveRoutine(db, routine);
    await archiveCustomExercise(db, customId);
    expect((await getRoutine(db, routine.id))?.exercises[0]?.exerciseName).toBe('Sled push');
  });
});
