import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'legacy', 'node_modules', 'platform'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      // The simulation must stay engine-free so it can be unit tested.
      'no-restricted-imports': 'off',
    },
  },
  {
    files: ['src/sim/**/*.ts', 'src/core/**/*.ts', 'src/config/**/*.ts', 'src/meta/**/*.ts', 'src/story/**/*.ts', 'src/platform/profile.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: [{ name: 'phaser', message: 'sim, core, config, meta, story and the profile must not depend on Phaser.' }] }],
    },
  },
);
