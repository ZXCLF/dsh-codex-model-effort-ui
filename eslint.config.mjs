import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';

/* 插件分块运行在宿主注入的浏览器环境里，用的是经典脚本（window + 全局函数），
 * 因此浏览器全局在这里显式声明；ES 内置对象由 languageOptions 自动提供。 */
const browserGlobals = {
  window: 'readonly',
  document: 'readonly',
  localStorage: 'readonly',
  MutationObserver: 'readonly',
  ResizeObserver: 'readonly',
  console: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  requestAnimationFrame: 'readonly',
  cancelAnimationFrame: 'readonly',
  performance: 'readonly',
  Node: 'readonly'
};

export default [
  { ignores: ['node_modules/**', '.npm-cache/**', '.npm-logs/**'] },
  js.configs.recommended,
  {
    files: ['client*.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'script',
      globals: browserGlobals
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      /* Hook 规则由 eslint-plugin-react-hooks 提供：本插件很多函数是自定义
       * Hook，条件调用/漏依赖是最容易复发的缺陷。 */
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'no-unused-vars': ['warn', { args: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-console': 'off'
    }
  },
  {
    files: ['test/**/*.mjs', 'eslint.config.mjs'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { console: 'readonly', URL: 'readonly' }
    },
    rules: {
      'no-unused-vars': ['warn', { args: 'none' }]
    }
  }
];
