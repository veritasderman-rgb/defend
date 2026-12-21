import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'zkusebni', 'ukazky'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    files: ['src/sim/**/*.ts'],
    ignores: ['src/sim/__tests__/**'],
    rules: {
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage'],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Náhoda jen přes mulberry32 ve stavu.' },
        { object: 'Date', property: 'now', message: 'Simulace nesmí číst čas.' },
      ],
    },
  },
);
