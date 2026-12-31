import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { STARTER_EXERCISES } from './seed/starterExercises';
import { formGuide } from './formGuides';
import { videoLink } from './types';

it('bundles a matching icon without illustrative video loops', () => {
  const manifest = readFileSync(resolve(__dirname, 'motionAssets.ts'), 'utf8');
  expect(manifest).not.toContain('.mp4');
  for (const { id } of STARTER_EXERCISES) {
    const path = '../../../assets/exercises/' + id + '.png';
    expect(manifest.split('  ' + id + ': {')[1]?.split('},')[0]).toContain(
      "require('" + path + "')",
    );
    expect(readFileSync(resolve(__dirname, path)).toString('ascii', 1, 4)).toBe('PNG');
  }
});
it('only offers fixed publisher links for matched variants', () => {
  const unmatched = [
    'jump_rope',
    'walking',
    'running',
    'cycling',
    'stationary_bike',
    'treadmill_run',
  ];
  for (const { id } of STARTER_EXERCISES) {
    const guide = formGuide(id);
    if (unmatched.includes(id)) {
      expect(guide).toBeUndefined();
      continue;
    }
    expect(videoLink.safeParse(guide?.url).success).toBe(true);
    expect(guide?.url).toMatch(
      /^https:\/\/(www\.puregym\.com|darebee\.com|www\.concept2\.com|www\.hingehealth\.com|www\.strengthlog\.com)\/[a-z0-9./-]+$/,
    );
  }
  expect(formGuide('leg_extension')?.url).toContain('quad-exercises/leg-extensions/');
  expect(formGuide('standing_leg_curl')?.url).toContain('hamstring-curl');
  expect(formGuide('chin_up')?.kind).toBe('animation');
  expect(formGuide('custom')).toBeUndefined();
  expect(formGuide('constructor')).toBeUndefined();
});
