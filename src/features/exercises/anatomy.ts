import type { Muscle } from './types';

export function combinedMuscles(
  exercises: readonly { primaryMuscles: Muscle[]; secondaryMuscles: Muscle[] }[],
) {
  const primary = new Set(exercises.flatMap((e) => e.primaryMuscles));
  const support = new Set(exercises.flatMap((e) => e.secondaryMuscles));
  return { primary: [...primary], secondary: [...support].filter((m) => !primary.has(m)) };
}

export type Side = 'front' | 'back';
interface Region {
  side: Side;
  /** Focus window in the 120 × 240 figure grid. */
  box: [number, number, number, number];
  path: string;
}

// Right half of each drawing. Paired regions are mirrored on the centre line.
export const silhouette =
  'M60 4 C72 4 73 12 71 20 Q69 28 66 30 L67 35 Q72 39 84 40 Q96 41 97 57 L103 79 Q109 88 111 102 L115 109 L116 118 L112 125 L108 123 L106 115 L103 117 L103 109 L104 104 Q96 94 95 82 L86 65 Q79 83 80 94 C84 107 91 116 87 142 L82 163 Q81 169 84 181 C86 195 79 205 80 219 L87 230 Q88 235 81 235 L71 233 L69 229 L71 219 Q71 208 68 196 Q64 183 69 171 L67 159 L62 132 L60 120Z';
export const regions: Record<Muscle, Region> = {
  chest: {
    side: 'front',
    box: [23, 26, 74, 56],
    path: 'M61 47 Q74 42 82 46 L86 57 Q83 67 69 66 Q61 66 61 61Z',
  },
  shoulders: {
    side: 'front',
    box: [66, 27, 47, 49],
    path: 'M80 41 Q97 37 97 59 L87 56 Q86 47 80 41Z',
  },
  biceps: {
    side: 'front',
    box: [73, 42, 44, 52],
    path: 'M87 57 L94 59 Q99 63 99 78 Q89 75 87 63Z',
  },
  forearms: {
    side: 'front',
    box: [80, 63, 47, 57],
    path: 'M96 78 L102 79 Q109 84 111 103 L105 104 Q97 93 96 78Z M100 81 L107 100',
  },
  abs: {
    side: 'front',
    box: [33, 57, 54, 62],
    path: 'M61 68 L69 67 L70 75 L61 76Z M61 77 L70 76 L70 84 L61 85Z M61 86 L70 85 L69 93 L61 94Z M61 95 L69 94 Q68 105 61 111Z',
  },
  obliques: {
    side: 'front',
    box: [52, 56, 48, 61],
    path: 'M72 67 L84 62 Q78 81 79 92 L70 98Z M72 77 L80 72 M71 87 L78 82',
  },
  hip_flexors: {
    side: 'front',
    box: [47, 82, 54, 52],
    path: 'M70 100 L79 94 L84 109 L72 119 L66 109Z',
  },
  quads: {
    side: 'front',
    box: [43, 97, 63, 77],
    path: 'M73 120 L85 110 Q92 131 81 159 L71 160 L68 151Z M73 120 Q82 138 76 158 M85 117 Q84 137 78 149',
  },
  adductors: {
    side: 'front',
    box: [35, 97, 50, 64],
    path: 'M61 118 L66 110 L72 120 L67 149 Q63 137 61 118Z',
  },
  traps: {
    side: 'back',
    box: [29, 20, 62, 68],
    path: 'M61 32 L66 31 Q67 38 81 41 L77 46 L70 52 L61 76Z',
  },
  upper_back: {
    side: 'back',
    box: [23, 33, 74, 55],
    path: 'M79 46 L86 58 L86 64 Q80 72 66 69 L72 53Z M71 57 L84 59',
  },
  lats: { side: 'back', box: [21, 48, 78, 65], path: 'M65 70 Q78 72 85 65 L79 86 L68 97 L65 82Z' },
  lower_back: {
    side: 'back',
    box: [30, 68, 60, 56],
    path: 'M61 76 L65 72 L67 98 L79 89 L80 99 Q67 101 61 111Z',
  },
  triceps: {
    side: 'back',
    box: [72, 40, 47, 54],
    path: 'M87 57 L96 58 L102 77 L95 79 L87 65Z M92 59 L97 75',
  },
  glutes: {
    side: 'back',
    box: [26, 86, 68, 58],
    path: 'M61 112 Q69 99 80 100 Q88 109 87 124 Q76 132 62 124Z',
  },
  hamstrings: {
    side: 'back',
    box: [41, 110, 62, 69],
    path: 'M63 126 Q77 132 87 125 Q88 141 81 163 L76 157 L69 164Z M72 130 L76 157 M82 130 L77 151',
  },
  calves: {
    side: 'back',
    box: [44, 151, 60, 73],
    path: 'M70 170 L76 164 L81 170 Q89 190 76 206 Q62 192 70 170Z M75 168 Q72 189 76 197',
  },
};
export const neutralDetails = {
  front:
    'M62 33 L65 33 L74 41 L61 44Z M70 164 Q76 160 81 164 L78 172 L73 172Z M71 175 L81 173 Q85 188 77 213 L73 215Z M73 176 L77 210 M62 114 L70 106 M106 108 L112 106',
  back: 'M82 41 Q96 40 96 57 L87 55Z M96 81 L102 79 L111 103 L105 104Z M72 203 L76 210 L79 203 L78 217 L73 217Z M62 108 L67 102',
};
