import { analyze, countAngles, type Frame } from './count';
it('requires extension, bend and return without prolonged tracking loss', () => {
  expect(countAngles([60, 170, 120, 60, 65, 160, 164, 85, 60, 155], 'Curl').reps).toBe(2);
  expect(countAngles([170, 120, 60, null, null, null, 160], 'Curl').reps).toBe(0);
  expect(countAngles([170, 160, 110, 109, 160], 'Squat').reps).toBe(0);
});
it('recognizes a single upright knee cycle and abstains on missing landmarks', () => {
  const frames = [0, 0, 1, 1, 0].map((bend) => {
    const frame: Frame = [];
    frame[11] = [0, 0, 1];
    frame[23] = [0, 1, 1];
    frame[25] = [0, 2, 1];
    frame[27] = [bend, 3 - bend, 1];
    return frame;
  });
  expect(analyze(frames).suggested).toMatchObject({ move: 'Squat', reps: 1 });
  expect(analyze([[], []]).suggested).toBeUndefined();
});
