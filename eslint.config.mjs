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
      /* 命名与体量下限：这个插件历史上出过一次 600+ 行的上帝组件，
       * 这里用 warn 而不是 error，既提醒又不阻断 CI。
       * SelectorImpl 目前仍在阈值之内，未来若拆出 chunk 可逐步收紧。 */
      /* id-length：只拦真正的命名退化，不拦回调/map 里的短参。
       * `h` = React.createElement、`t` = 本地化、`P` = CSS 前缀、
       * `e` = event，`i/j/k/g/q/f/x/v` 是 `.map()`/`.filter()` 的
       * 常见短参，保留为例外以避免警告淹没真正问题。
       * 新增短名请追加到这里并在同一处说明用途。 */
      'id-length': ['warn', { min: 2, exceptions: ['i', 'j', 'k', 'h', 't', 'P', 'e', 'g', 'q', 'f', 'x', 'v', 'd', 's', 'm', 'n', 'r', 'a', 'b'] }],
      /* factory 装配函数天然较长（承载 Hook、组件、lazy 编排、apply），
       * 阈值放到 1000；真正的"上帝组件"是 SelectorImpl（当前 686 行），
       * 若将来拆分，可再收紧这两个值。 */
      'max-lines-per-function': ['warn', { max: 1000, skipBlankLines: true, skipComments: true }],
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
