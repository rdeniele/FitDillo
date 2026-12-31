import { createSet } from './engine';
import { detectRecords, estimateOneRepMax, formatRecordValue, recordValuesForSet } from './records';
import type { WorkoutSet } from './types';

const done = (values: Partial<WorkoutSet>): WorkoutSet => createSet({ completedAt: 1, ...values });

describe('estimateOneRepMax', () => {
  it('returns the weight itself for a single', () => {
    expect(estimateOneRepMax(140, 1)).toBe(140);
  });

  it('uses the Epley formula for 2 to 12 reps', () => {
    expect(estimateOneRepMax(100, 5)).toBeCloseTo(116.67, 2);
    expect(estimateOneRepMax(60, 12)).toBeCloseTo(84, 5);
  });

  it('declines to estimate from high-rep sets or no load', () => {
    expect(estimateOneRepMax(40, 13)).toBeNull();
    expect(estimateOneRepMax(0, 5)).toBeNull();
    expect(estimateOneRepMax(100, 0)).toBeNull();
  });
});

describe('recordValuesForSet', () => {
  it('measures weighted sets by weight, set volume and estimated max', () => {
    expect(recordValuesForSet('weight_reps', done({ weightKg: 100, reps: 5 }))).toEqual({
      max_weight: 100,
      max_set_volume: 500,
      est_1rm: expect.closeTo(116.67, 2),
    });
  });

  it('measures bodyweight sets by reps, and by added weight when there is some', () => {
    expect(recordValuesForSet('weighted_bodyweight', done({ weightKg: 0, reps: 12 }))).toEqual({
      max_reps: 12,
    });
    expect(recordValuesForSet('weighted_bodyweight', done({ weightKg: 10, reps: 6 }))).toEqual({
      max_reps: 6,
      max_weight: 10,
    });
  });

  it('never treats assistance as a weight record', () => {
    expect(recordValuesForSet('assisted_bodyweight', done({ weightKg: 30, reps: 8 }))).toEqual({
      max_reps: 8,
    });
  });

  it('measures timed and distance sets', () => {
    expect(recordValuesForSet('duration', done({ durationS: 90 }))).toEqual({ max_duration: 90 });
    expect(
      recordValuesForSet('distance_duration', done({ distanceM: 5000, durationS: 1500 })),
    ).toEqual({ max_distance: 5000, max_duration: 1500 });
  });
});

describe('detectRecords', () => {
  it('reports a first performance as a baseline with no previous value', () => {
    const records = detectRecords('reps_only', [done({ id: 'a', reps: 20 })], {});
    expect(records).toEqual([{ kind: 'max_reps', value: 20, previousValue: null, setId: 'a' }]);
  });

  it('reports only improvements, crediting the best set of the session', () => {
    const sets = [
      done({ id: 'a', weightKg: 100, reps: 5 }),
      done({ id: 'b', weightKg: 105, reps: 3 }),
      done({ id: 'c', weightKg: 90, reps: 8 }),
    ];
    const records = detectRecords('weight_reps', sets, {
      max_weight: 102.5,
      max_set_volume: 800,
      est_1rm: 110,
    });

    expect(records).toEqual([
      { kind: 'max_weight', value: 105, previousValue: 102.5, setId: 'b' },
      // 100 x 5 estimates higher than 105 x 3 and 90 x 8.
      { kind: 'est_1rm', value: expect.closeTo(116.67, 2), previousValue: 110, setId: 'a' },
    ]);
  });

  it('does not report a tie', () => {
    const records = detectRecords('duration', [done({ durationS: 60 })], { max_duration: 60 });
    expect(records).toEqual([]);
  });

  it('ignores warm-up sets and sets that were not completed', () => {
    const sets = [
      done({ setType: 'warmup', weightKg: 200, reps: 1 }),
      createSet({ weightKg: 300, reps: 1 }),
      done({ id: 'real', weightKg: 100, reps: 5 }),
    ];
    const records = detectRecords('weight_reps', sets, {});
    expect(records.find((record) => record.kind === 'max_weight')).toMatchObject({
      value: 100,
      setId: 'real',
    });
  });
});

describe('formatRecordValue', () => {
  const metric = { weight: 'kg', distance: 'km' } as const;
  const imperial = { weight: 'lb', distance: 'mi' } as const;

  it('formats each kind in the chosen units', () => {
    expect(formatRecordValue('max_weight', 100, metric)).toBe('100 kg');
    expect(formatRecordValue('max_weight', 100, imperial)).toBe('220.46 lb');
    expect(formatRecordValue('max_reps', 15, metric)).toBe('15 reps');
    expect(formatRecordValue('max_duration', 95, metric)).toBe('1:35');
    expect(formatRecordValue('max_distance', 5000, metric)).toBe('5 km');
    expect(formatRecordValue('max_distance', 1609.344, imperial)).toBe('1 mi');
  });
});
