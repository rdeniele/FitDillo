export const cutoffKey = 'food.resetClock';
export const windowKey = 'schedule.fastingClock';
export function windowLabel(start: string, end: string) {
  const from = minutes(start),
    until = minutes(end);
  if (from === null || until === null || from === until) return null;
  const length = (until - from + 1440) % 1440;
  return (
    start +
    ' – ' +
    end +
    (until < from ? ' next day' : '') +
    ' · ' +
    Math.floor(length / 60) +
    ' h ' +
    (length % 60) +
    ' min'
  );
}
export function minutes(clock: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) return null;
  return Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
}
export function trackingDay(now: Date, clock: string) {
  const before = now.getHours() * 60 + now.getMinutes() < (minutes(clock) ?? 0);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - Number(before));
}

export function clockText(value: number) {
  const minute = ((value % 1440) + 1440) % 1440;
  return (
    String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
  );
}

export function readWindow(raw?: string) {
  const [from, until, extra] = (raw ?? '').split('|');
  if (!from || !until || extra !== undefined || !windowLabel(from, until)) return;
  return { from, until };
}

// The stored interval is the fasting period. Its complement is the eating window.
// Use local boundaries on adjacent dates to accommodate overnight and DST changes.
export function windowProgress(now: Date, window: { from: string; until: string }) {
  const start = minutes(window.from)!;
  const end = minutes(window.until)!;
  const events = [-1, 0, 1]
    .flatMap((offset) =>
      [start, end].map((time) => ({
        at: new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 0, time).getTime(),
        fasting: time === start,
      })),
    )
    .sort((a, b) => a.at - b.at);
  const index = events.findIndex((e) => e.at > now.getTime());
  const previous = events[index - 1]!;
  const next = events[index]!;
  return {
    fasting: previous.fasting,
    remaining: Math.ceil((next.at - now.getTime()) / 60000),
    fraction: (now.getTime() - previous.at) / (next.at - previous.at),
  };
}
