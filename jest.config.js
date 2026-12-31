const preset = require('jest-expo/jest-preset');

// Packages published as untranspiled source that Babel must process in tests.
// This is the jest-expo list plus phosphor-react-native (imported per icon from src/).
const transformed = [
  '.pnpm',
  'react-native',
  '@react-native',
  '@react-native-community',
  'expo',
  '@expo',
  '@expo-google-fonts',
  'react-navigation',
  '@react-navigation',
  '@sentry/react-native',
  'native-base',
  'phosphor-react-native',
];

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  modulePathIgnorePatterns: ['<rootDir>/tmp/'],
  testMatch: ['**/*.test.ts', '**/*.test.tsx'],
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/', '/dist/'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    // tsconfig points these imports at type declarations so tsc does not check the
    // library's source. Tests need the real modules, so the key jest-expo derives from
    // tsconfig is overridden here.
    '^phosphor\\-react\\-native/src/icons/(.*)$':
      '<rootDir>/node_modules/phosphor-react-native/src/icons/$1.tsx',
  },
  transformIgnorePatterns: [
    `/node_modules/(?!(${transformed.join('|')}))`,
    ...preset.transformIgnorePatterns.slice(1),
  ],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
};
