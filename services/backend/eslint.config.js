const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'commonjs',
      globals: { ...globals.node },
    },
    rules: {
      // Express error handlers must declare `next`, even when unused
      'no-unused-vars': ['error', { argsIgnorePattern: '^next$' }],
      eqeqeq: 'error',
      'prefer-const': 'error',
    },
  },
  {
    // the browser script in the frontend
    files: ['public/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: { ...globals.browser },
    },
  },
  { ignores: ['node_modules/**'] },
];
