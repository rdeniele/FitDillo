const expo = require('eslint-config-expo/flat');

module.exports = [
  ...expo,
  {
    ignores: ['node_modules/**', 'android/**', 'ios/**', 'dist/**', '.expo/**', 'coverage/**'],
  },
  {
    files: ['app/**/*.{ts,tsx}', 'src/**/*.{ts,tsx}'],
    rules: {
      // Business logic must stay out of route files and UI must not reach into SQL directly.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'expo-sqlite',
              message: 'Only src/db/expoConnection.ts may import expo-sqlite. Use repositories.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/db/expoConnection.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
];
