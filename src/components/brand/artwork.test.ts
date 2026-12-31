import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { brand } from '@/design/tokens';

import { expo } from '../../../app.json';
import artwork from './artwork.json';

const root = resolve(__dirname, '../../..');
const adaptive = expo.android.adaptiveIcon;

function checkPng(path: string, size: number) {
  const bytes = readFileSync(resolve(root, path));
  expect(bytes.toString('hex', 0, 8)).toBe('89504e470d0a1a0a');
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([size, size]);
}

it('uses the same geometry in the exported mark and app', () => {
  const svg = readFileSync(resolve(root, 'assets/mark.svg'), 'utf8');
  expect(svg).toContain(`d="${artwork.mark}"`);
  for (const [, path] of artwork.details) expect(svg).toContain(`d="${path}"`);
  expect(expo.name).toBe('FitDillo');
});

it('ships square launcher assets on the pine background', () => {
  expect(adaptive.backgroundColor).toBe(brand.pine);
  checkPng(expo.icon, 1024);
  checkPng(adaptive.foregroundImage, 1024);
  checkPng(adaptive.monochromeImage, 1024);
  checkPng(expo.web.favicon, 48);
});

it('matches the launch background and supplies a high-resolution mark', () => {
  const plugin = expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-splash-screen');
  const config = plugin?.[1];
  if (!config || typeof config === 'string' || !('image' in config))
    throw new Error('Missing splash configuration');
  expect(config.backgroundColor).toBe(brand.pine);
  checkPng(config.image, 512);
});
