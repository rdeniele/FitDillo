import {
  dayKey,
  formatClock,
  formatDay,
  formatDuration,
  formatSeconds,
  formatTimeOfDay,
  parseSeconds,
  weekDays,
} from './time';
import {
  formatDistance,
  formatNumber,
  formatWeight,
  fromKg,
  parseDecimal,
  parseWholeNumber,
  toCm,
  toKg,
  toMetres,
} from './units';

describe('units', () => {
  it('converts weight both ways without drift', () => {
    expect(toKg(100, 'kg')).toBe(100);
    expect(toKg(225, 'lb')).toBeCloseTo(102.058, 3);
    for (const pounds of [2.5, 45, 135, 225.5, 405]) {
      expect(formatNumber(fromKg(toKg(pounds, 'lb'), 'lb'))).toBe(String(pounds));
    }
  });

  it('converts length and distance', () => {
    expect(toCm(70, 'in')).toBeCloseTo(177.8, 5);
    expect(toMetres(5, 'km')).toBe(5000);
    expect(toMetres(1, 'mi')).toBeCloseTo(1609.344, 5);
  });

  it('formats without trailing zeros', () => {
    expect(formatNumber(60)).toBe('60');
    expect(formatNumber(62.5)).toBe('62.5');
    expect(formatNumber(1.005)).toBe('1.01');
    expect(formatNumber(102.0583, 1)).toBe('102.1');
    expect(formatWeight(100, 'lb')).toBe('220.46 lb');
    expect(formatDistance(2500, 'km')).toBe('2.5 km');
  });

  it('parses what people type, including a decimal comma', () => {
    expect(parseDecimal('82.5')).toBe(82.5);
    expect(parseDecimal(' 82,5 ')).toBe(82.5);
    expect(parseDecimal('82.')).toBe(82);
    expect(parseDecimal('.5')).toBe(0.5);
    expect(parseDecimal('0')).toBe(0);
  });

  it('rejects anything that is not a plain non-negative number', () => {
    for (const text of ['', ' ', '-5', '1e3', 'abc', '1.2.3', '12kg', '1.2345', 'Infinity']) {
      expect(parseDecimal(text)).toBeNull();
    }
    expect(parseWholeNumber('12')).toBe(12);
    for (const text of ['', '1.5', '-1', '12 reps', '1234567']) {
      expect(parseWholeNumber(text)).toBeNull();
    }
  });
});

describe('time', () => {
  it('formats running clocks', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(65_000)).toBe('01:05');
    expect(formatClock(3_725_000)).toBe('1:02:05');
    expect(formatClock(-500)).toBe('00:00');
  });

  it('formats durations for summaries', () => {
    expect(formatDuration(20_000)).toBe('0 min');
    expect(formatDuration(45 * 60_000)).toBe('45 min');
    expect(formatDuration(60 * 60_000)).toBe('1 h');
    expect(formatDuration(95 * 60_000)).toBe('1 h 35 min');
  });

  it('formats and parses set durations', () => {
    expect(formatSeconds(90)).toBe('1:30');
    expect(formatSeconds(5)).toBe('0:05');
    expect(parseSeconds('90')).toBe(90);
    expect(parseSeconds('1:30')).toBe(90);
    expect(parseSeconds('1:02:03')).toBe(3723);
    for (const text of ['', '1:75', 'abc', '1:', ':30', '1:2:3:4']) {
      expect(parseSeconds(text)).toBeNull();
    }
  });

  it('groups timestamps by local calendar day', () => {
    const lateEvening = new Date(2026, 11, 30, 23, 59).getTime();
    const justAfterMidnight = new Date(2026, 11, 31, 0, 1).getTime();
    expect(dayKey(lateEvening)).toBe('2026-12-30');
    expect(dayKey(justAfterMidnight)).toBe('2026-12-31');
  });

  it('builds a Monday-first week, across month and year boundaries', () => {
    const wednesday = new Date(2026, 11, 30, 15, 0);
    const days = weekDays(wednesday);
    expect(days.map(dayKey)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(days[0]?.getDay()).toBe(1);
    // A Sunday belongs to the week that started the Monday before.
    expect(weekDays(new Date(2027, 0, 3)).map(dayKey)[0]).toBe('2026-12-28');
  });

  it('formats dates and times without relying on device locale', () => {
    const moment = new Date(2026, 11, 30, 7, 5).getTime();
    expect(formatDay(moment)).toBe('Wed, Dec 30');
    expect(formatDay(moment, true)).toBe('Wed, Dec 30, 2026');
    expect(formatTimeOfDay(moment)).toBe('7:05 AM');
    expect(formatTimeOfDay(new Date(2026, 11, 30, 0, 30).getTime())).toBe('12:30 AM');
    expect(formatTimeOfDay(new Date(2026, 11, 30, 12, 0).getTime())).toBe('12:00 PM');
  });
});
