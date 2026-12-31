import { createSet } from './engine';
import { suggestTarget, type ProgressionInput } from './progression';
import type { WorkoutSet } from './types';
import type { ExerciseSession } from './workoutRepo';

const day = 86400000;
const now = 100 * day;
const logged = (changes: Partial<WorkoutSet> = {}) =>
  createSet({ completedAt: now - day, weightKg: 50, reps: 10, ...changes });
const session = (daysAgo: number): ExerciseSession => ({
  trackingType: 'weight_reps',
  workoutId: String(daysAgo),
  workoutName: 'Legs',
  endedAt: now - daysAgo * day,
  sets: [logged(), logged()],
});
function example(): ProgressionInput {
  return {
    now,
    exercise: {
      id: 'block',
      exerciseId: 'squat',
      exerciseName: 'Squat',
      trackingType: 'weight_reps',
      notes: '',
      restSeconds: null,
      sets: [
        createSet({ targetRepsMin: 8, targetRepsMax: 10 }),
        createSet({ targetRepsMin: 8, targetRepsMax: 10 }),
      ],
    },
    sessions: [session(2), session(6)],
    environment: {
      id: 'home',
      kind: 'home',
      name: 'Home',
      equipmentIds: ['barbell', 'squat_rack'],
      weightsKg: { barbell: [55, 52.5, 50] },
    },
    equipmentIds: ['barbell', 'squat_rack'],
  };
}

describe('optional progression', () => {
  it('uses the smallest available increase up to 5% and restarts at the minimum without mutating inputs', () => {
    const input = example();
    input.sessions[0]!.sets.unshift(logged({ setType: 'warmup', reps: 5, weightKg: 10 }));
    const before = JSON.stringify(input);
    expect(suggestTarget(input)).toMatchObject({
      kind: 'load',
      target: { weightKg: 52.5, reps: 8 },
    });
    expect(JSON.stringify(input)).toBe(before);
  });

  it('offers a single rep inside the range after one full session', () => {
    const input = example();
    input.sessions.pop();
    input.sessions[0]!.sets[0] = logged({ reps: 9 });
    expect(suggestTarget(input)).toMatchObject({
      kind: 'reps',
      target: { weightKg: 50, reps: 10 },
    });
  });

  it('never repeats a previous first set above the current rep ceiling', () => {
    const input = example();
    input.sessions.pop();
    input.sessions[0]!.sets[0] = logged({ reps: 12 });
    const result = suggestTarget(input);
    expect(result.kind).toBe('hold');
    expect(result.target).toBeUndefined();
  });
  it('requires the upper bound across both sessions and every working set', () => {
    for (const i of [0, 1]) {
      const input = example();
      input.sessions[i]!.sets[1] = logged({ reps: 9 });
      expect(suggestTarget(input).kind).toBe('repeat');
    }
  });

  it('requires comparable sessions without a routine rep target', () => {
    const input = example();
    input.exercise.sets = [createSet()];
    input.exercise.trackingType = 'reps_only';
    input.environment = null;
    input.equipmentIds = [];
    for (const s of input.sessions) {
      s.trackingType = 'reps_only';
      s.sets = [logged({ weightKg: null })];
    }
    expect(suggestTarget(input)).toMatchObject({
      kind: 'reps',
      target: { weightKg: null, reps: 11 },
    });
    input.sessions[1]!.sets[0]!.reps = 12;
    expect(suggestTarget(input).kind).toBe('repeat');
    input.sessions.pop();
    expect(suggestTarget(input).kind).toBe('repeat');
  });

  it('never guesses a load without inventory or when the jump exceeds 5%', () => {
    const input = example();
    input.environment!.weightsKg = { barbell: [50, 53] };
    expect(suggestTarget(input)).toMatchObject({ kind: 'repeat', target: { weightKg: 50 } });
    input.environment = null;
    expect(suggestTarget(input).kind).toBe('repeat');
  });

  it('requires an explicit dumbbell count and uses the total logged load', () => {
    const input = example();
    input.equipmentIds = ['dumbbells'];
    input.environment!.equipmentIds = ['dumbbells'];
    input.environment!.weightsKg = { dumbbells: [25, 26] };
    expect(suggestTarget(input).kind).toBe('hold');
    expect(suggestTarget({ ...input, dumbbellCount: 1 }).kind).toBe('hold');
    expect(suggestTarget({ ...input, dumbbellCount: 2 })).toMatchObject({
      kind: 'load',
      target: { weightKg: 52, reps: 8 },
    });
  });

  it.each<Partial<WorkoutSet>>([
    { rpe: 9 },
    { setType: 'failure' },
    { setType: 'drop' },
    { completedAt: null },
    { reps: null },
    { weightKg: null },
    { weightKg: 45 },
    { reps: 7 },
  ])('holds for unsuitable prior work %j', (change) => {
    const input = example();
    input.sessions[0]!.sets[1] = logged(change);
    expect(suggestTarget(input).kind).toBe('hold');
    expect(suggestTarget(input).target).toBeUndefined();
  });

  it('holds when history is missing, stale, incomplete or measured differently', () => {
    const input = example();
    expect(suggestTarget({ ...input, sessions: [] }).kind).toBe('hold');
    expect(suggestTarget({ ...input, sessions: [session(29)] }).kind).toBe('hold');
    input.sessions[0]!.sets.pop();
    expect(suggestTarget(input).kind).toBe('hold');
    input.sessions = [{ ...session(3), trackingType: 'duration' }];
    expect(suggestTarget(input).kind).toBe('hold');
  });
  it('respects missing equipment, programmed loads and typed values', () => {
    const input = example();
    expect(suggestTarget({ ...input, equipmentIds: ['cable'] }).kind).toBe('hold');
    input.exercise.sets[0]!.targetWeightKg = 40;
    expect(suggestTarget(input).kind).toBe('hold');
    input.exercise.sets[0] = createSet({ reps: 8, targetRepsMin: 8, targetRepsMax: 10 });
    expect(suggestTarget(input).kind).toBe('hold');
  });
});
