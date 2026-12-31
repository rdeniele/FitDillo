import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { STARTER_EXERCISES } from './seed/starterExercises';

it('bundles a matching icon and MP4 guide for every starter exercise', () => {
  const manifest = readFileSync(resolve(__dirname, 'motionAssets.ts'), 'utf8');
  for (const { id } of STARTER_EXERCISES) {
    const entry = manifest.split('  ' + id + ': {')[1]?.split('},')[0] ?? '';
    for (const ext of ['png', 'mp4']) {
      const path = '../../../assets/exercises/' + id + '.' + ext;
      expect(entry).toContain("require('" + path + "')");
      const bytes = readFileSync(resolve(__dirname, path));
      expect(ext === 'mp4' ? bytes.toString('ascii', 4, 8) : bytes.toString('ascii', 1, 4)).toBe(
        ext === 'mp4' ? 'ftyp' : 'PNG',
      );
    }
  }
});
