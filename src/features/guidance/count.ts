export type Point = [number, number, number];
export type Frame = Point[];
export const movements = ['Squat', 'Curl', 'Push-up'] as const;
export type Movement = (typeof movements)[number];

function angle(a: Point, b: Point, c: Point) {
  const x = a[0] - b[0],
    y = a[1] - b[1],
    u = c[0] - b[0],
    v = c[1] - b[1];
  const length = Math.hypot(x, y) * Math.hypot(u, v);
  if (!length) return null;
  return (Math.acos(Math.max(-1, Math.min(1, (x * u + y * v) / length))) * 180) / Math.PI;
}
function measure(frame: Frame, move: Movement, side: number) {
  const shoulder = frame[11 + side],
    hip = frame[23 + side];
  if (!shoulder || !hip || Math.min(shoulder[2], hip[2]) < 0.55) return null;
  const horizontal = Math.abs(shoulder[0] - hip[0]) > Math.abs(shoulder[1] - hip[1]);
  if (horizontal !== (move === 'Push-up')) return null;
  const start = move === 'Squat' ? 23 : 11;
  const a = frame[start + side],
    b = frame[start + side + 2],
    c = frame[start + side + 4];
  if (!a || !b || !c || Math.min(a[2], b[2], c[2]) < 0.6) return null;
  return angle(a, b, c);
}

// A repetition must return to extension. Never join partial motions across long occlusions.
export function countAngles(samples: (number | null)[], move: Movement) {
  let ready = false,
    bent = false,
    missing = 0,
    reps = 0,
    visible = 0,
    extendedAt = 0;
  const low = move === 'Curl' ? 70 : 105;
  samples.forEach((value, i) => {
    if (value === null || !Number.isFinite(value)) {
      if (++missing >= 3) {
        ready = false;
        bent = false;
      }
      return;
    }
    visible++;
    missing = 0;
    if (value >= 150) {
      if (bent && i - extendedAt >= 4) reps++;
      if (!ready || bent) extendedAt = i;
      ready = true;
      bent = false;
    } else if (ready && value <= low) bent = true;
  });
  return { move, reps, coverage: visible / Math.max(1, samples.length) };
}
export function analyze(frames: Frame[]) {
  const counts = movements.map((move) => {
    const sides = [0, 1].map((side) =>
      countAngles(
        frames.map((frame) => measure(frame, move, side)),
        move,
      ),
    );
    return sides.sort((a, b) => b.coverage - a.coverage || b.reps - a.reps)[0]!;
  });
  const plausible = counts.filter((row) => row.reps > 0 && row.coverage >= 0.65);
  return { counts, suggested: plausible.length === 1 ? plausible[0] : undefined };
}
