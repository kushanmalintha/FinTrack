// Firestore security rules tests. They run in Node against the Firestore emulator, so they use
// their own config instead of the React Native preset. Run with: npm run test:rules
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/firebase/tests'],
  testMatch: ['**/*.test.ts'],
  transform: {
    '\\.[jt]sx?$': [
      'babel-jest',
      {
        presets: [
          [require.resolve('@babel/preset-env'), { targets: { node: 'current' } }],
          require.resolve('@babel/preset-typescript'),
        ],
      },
    ],
  },
  testTimeout: 30000,
};
