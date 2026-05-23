/**
 * Jest configuration for @numen-labs/mo7ami-legal-math.
 *
 * Uses ts-jest with isolated modules for fast TS compilation. No Next.js,
 * no React, no DOM — these are pure-function tests.
 */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  transform: {
    // isolatedModules:false because the barrel re-export pattern
    // (src/severance/constants.ts → ../legal-anchors → ./labor-code) needs
    // ts-jest to inspect each re-exported binding to know it's a value
    // (not a type-only export). With isolatedModules:true ts-jest cannot
    // tell the difference and elides value re-exports as `export {}`,
    // which makes SEVERANCE_BRACKETS resolve to undefined at runtime.
    '^.+\\.ts$': ['ts-jest', { isolatedModules: false, tsconfig: 'tsconfig.test.json' }],
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/__tests__/**',
    '!src/**/index.ts',
  ],
  testTimeout: 30000,
  verbose: false,
};
