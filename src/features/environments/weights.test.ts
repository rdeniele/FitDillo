import { openTestDatabase } from '../../../tests/support/nodeConnection';
import { seedReferenceData } from '../exercises/exerciseRepo';
import { listEnvironments, saveEnvironment } from './environmentRepo';
import { describeLoads, parseLoads } from './weights';

it('validates weights and preserves original precision across unit changes', () => {
  expect(parseLoads('10 2,5 10', 'kg')).toEqual([2.5, 10]);
  expect(parseLoads('3 -5', 'lb')).toBeNull();
  expect(parseLoads('0', 'kg')).toBeNull();
  const original = [1.25, 7.5];
  expect(parseLoads(describeLoads(original, 'lb'), 'lb', original)).toEqual(original);
});

it('saves weights per place, rolls back invalid changes and removes detached weights', async () => {
  const db = await openTestDatabase();
  await seedReferenceData(db);
  const home = {
    name: 'Home',
    kind: 'home' as const,
    equipmentIds: ['dumbbells'],
    weightsKg: { dumbbells: [5, 10, 5] },
  };
  const id = await saveEnvironment(db, home);
  await expect(
    saveEnvironment(db, { ...home, weightsKg: { dumbbells: [-1] } }, id),
  ).rejects.toThrow();
  expect((await listEnvironments(db))[0]?.weightsKg).toEqual({ dumbbells: [5, 10] });
  await saveEnvironment(db, { ...home, kind: 'bodyweight' }, id);
  expect(await db.all('SELECT * FROM available_weights')).toEqual([]);
  await db.close();
});
