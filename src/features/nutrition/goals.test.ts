import { openTestDatabase } from '../../../tests/support/nodeConnection';
import { getSetting, setSetting } from '../settings/settingsRepo';
import {
  changeWater,
  loggedRun,
  readGoals,
  readWater,
  targetsFor,
  validGoals,
  waterKey,
  waterTotal,
} from './goals';

it('preserves old goals while letting manual targets take precedence over recommended ones', () => {
  const old = readGoals('{"kcal":"2100","protein":""}');
  expect(targetsFor(old, { kcal: 1700, protein: 80, waterMl: 1900 })).toEqual({
    kcal: 2100,
    protein: 80,
    waterMl: 1900,
  });
  expect(targetsFor(readGoals('malformed'))).toEqual({});
  expect(validGoals('', '100', { waterMl: '2000', fat: '56.5' })).toBe(true);
  expect(validGoals('', '100', { waterMl: '-10' })).toBe(false);
  expect(validGoals('', '100', { waterMl: '1.2' })).toBe(false);
});
it('keeps drinks separate by tracking date and undoes only the last addition', async () => {
  const db = await openTestDatabase();
  const date = waterKey('2026-12-31');
  await setSetting(db, date, JSON.stringify(changeWater(undefined, 250)));
  const next = changeWater((await getSetting(db, date))!, 330);
  await setSetting(db, date, JSON.stringify(next));
  const stored = (await getSetting(db, date))!;
  expect(waterTotal(readWater(stored)!)).toBe(580);
  expect(changeWater(stored, 'undo')).toEqual([250]);
  expect(await getSetting(db, waterKey('2027-01-01'))).toBeNull();
  expect(() => changeWater('broken', 200)).toThrow();
  expect(() => changeWater('[]', 0)).toThrow();
  expect(() => changeWater('[]', 2500)).toThrow();
});
it('counts consecutive logged days only through the first gap', () => {
  expect(loggedRun([true, true, false, true])).toBe(2);
  expect(loggedRun([false, true])).toBe(0);
  expect(loggedRun(Array(7).fill(true))).toBe(7);
});
