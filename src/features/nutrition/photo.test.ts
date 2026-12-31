import { histogram, nearest, remember, readExamples } from './photo';
it('matches personal colors, rejects unknown or ambiguous samples and supports correction', () => {
  const bins = histogram(new Uint8Array(4096));
  const food = { name: 'Rice', bins };
  const other = { name: 'Egg', bins };
  expect(nearest(bins, [food])).toBe('Rice');
  expect(nearest(histogram(new Uint8Array(4096).fill(255)), [food])).toBeUndefined();
  expect(nearest(bins, [food, other])).toBeUndefined();
  expect(nearest(bins, remember([food], other))).toBe('Egg');
  expect(readExamples('bad')).toEqual([]);
});
