import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

// Layer rule (design §1): engine files may only import other engine files.
//
// `depth` is how many folders a file sits below src/engine/, which is also how many
// times it can go up with "../" before it leaves the engine. For example,
// src/engine/math/vec3.js has depth 1: "../body.js" is fine, "../../render/x.js" is not.
function engineImportRule(depth) {
  const upwards = depth > 0 ? `|(?:\\.\\./){1,${depth}}` : '';
  const insideEngine = `(?:\\./${upwards})(?!.*\\.\\.(?:/|$))`;

  return {
    files: [`src/engine/${'*/'.repeat(depth)}*.js`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: `^(?!${insideEngine})`,
              message:
                'The physics engine may only import files inside src/engine/ (design §1). No Three.js, libraries or other layers.',
            },
          ],
        },
      ],
    },
  };
}

export default [
  { ignores: ['dist/', 'coverage/'] },

  js.configs.recommended,
  {
    rules: {
      eqeqeq: 'error',
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },

  // Tooling files run in Node.js.
  {
    files: ['*.config.js', 'benchmarks/*.js'],
    languageOptions: { globals: globals.node },
  },

  // Every layer except the engine may use browser features such as `document`.
  // The engine doesn't get these globals, so using one there is a "not defined" error.
  {
    files: ['src/**/*.js'],
    ignores: ['src/engine/**'],
    languageOptions: { globals: globals.browser },
  },

  // The design's deepest engine folder is collision/narrowphase/ (depth 2).
  // One spare level is covered too.
  engineImportRule(0),
  engineImportRule(1),
  engineImportRule(2),
  engineImportRule(3),
  {
    files: ['src/engine/**/*.js'],
    rules: {
      // `no-restricted-imports` doesn't check import('...'), so block that form entirely.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ImportExpression',
          message: 'Use a normal import at the top of the file in the physics engine.',
        },
      ],
    },
  },

  // Must be last: turns off ESLint rules that would disagree with Prettier.
  prettier,
];
