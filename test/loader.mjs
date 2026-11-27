/**
 * 测试用装载器：插件的分块不是 ESM，而是通过
 * `window.__ModuleLoader__.load({ chunk, factory })` 注册的。这里用 vm 提供
 * 一个最小的 window/console 沙箱，取出 factory 并执行它，从而在 Node 里直接
 * 加载分块，无需浏览器或 DSH 运行时。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

/** 加载一个分块并返回它的 module.exports。 */
export function loadChunk(name) {
  const file = fileURLToPath(new URL(`../${name}`, import.meta.url));
  let descriptor = null;
  const sandbox = {
    console: { warn() {}, log() {}, error() {} },
    window: { __ModuleLoader__: { load(d) { descriptor = d; } } }
  };
  vm.runInNewContext(readFileSync(file, 'utf8'), sandbox, { filename: file });
  if (!descriptor) throw new Error(`chunk not registered: ${name}`);
  return descriptor.factory(() => ({}));
}

/** 加载 client.js 的插件对象（factory 只要求 react，提供最小桩）。 */
export function loadPlugin(source) {
  const React = {
    createElement() {},
    useState(value) { return [typeof value === 'function' ? value() : value, () => {}]; },
    useEffect() {},
    useLayoutEffect() {},
    useRef(value) { return { current: value }; },
    useSyncExternalStore(subscribe, getSnapshot) { return getSnapshot(); },
    useMemo(fn) { return fn(); },
    lazy(fn) { return fn; },
    Suspense: 'Suspense'
  };
  let descriptor = null;
  const sandbox = {
    console: { warn() {}, log() {}, error() {} },
    window: {
      innerHeight: 900,
      __ModuleLoader__: { load(d) { descriptor = d; } }
    }
  };
  const file = fileURLToPath(new URL('../client.js', import.meta.url));
  vm.runInNewContext(source ?? readFileSync(file, 'utf8'), sandbox, { filename: file });
  if (!descriptor) throw new Error('client.js not registered');
  return descriptor.factory(id => (id === 'react' ? React : {}));
}
