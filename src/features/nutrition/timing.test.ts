import { clockText, readWindow, windowProgress, minutes, trackingDay, windowLabel } from './timing';
it('describes overnight windows and rejects identical times', () => {
  expect(windowLabel('23:45', '02:05')).toContain('next day · 2 h 20 min');
  expect(windowLabel('00:00', '00:00')).toBeNull();
});

it('uses the previous date before an overnight reset', () => {
  expect(trackingDay(new Date(2027, 0, 1, 3, 59), '04:00')).toEqual(new Date(2026, 11, 31));
  expect(trackingDay(new Date(2027, 0, 1, 4), '04:00')).toEqual(new Date(2027, 0, 1));
  expect(minutes('24:00')).toBeNull();
  expect(minutes('23:59')).toBe(1439);
});
it('uses saved fast hours across midnight, switching exactly at both boundaries', () => {
  const interval = readWindow('20:00|08:00')!;
  expect(windowProgress(new Date(2027, 0, 1, 2), interval)).toEqual({
    fasting: true,
    remaining: 360,
    fraction: 0.5,
  });
  expect(windowProgress(new Date(2027, 0, 1, 8), interval)).toEqual({
    fasting: false,
    remaining: 720,
    fraction: 0,
  });
  expect(windowProgress(new Date(2027, 0, 1, 20), interval)).toEqual({
    fasting: true,
    remaining: 720,
    fraction: 0,
  });
});
it('supports daytime fasting and ignores disabled or invalid settings', () => {
  expect(windowProgress(new Date(2027, 0, 1, 23, 59), readWindow('06:30|18:00')!)).toMatchObject({
    fasting: false,
    remaining: 391,
  });
  for (const raw of ['', '24:00|20:00', '10:00|10:00', '01:00|05:00|x'])
    expect(readWindow(raw)).toBeUndefined();
  expect(clockText(20 * 60 + 14 * 60)).toBe('10:00');
  expect(clockText(-1)).toBe('23:59');
});
