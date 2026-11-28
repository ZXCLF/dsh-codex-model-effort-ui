/**
 * client.views.js 冒烟测试。
 *
 * 新分块 `client.views.js` 承载模型页与强度面板的渲染函数；这里只验证：
 *   1. 分块能被 `window.__ModuleLoader__` 沙箱装载
 *   2. 导出的 `renderModelsView` / `renderEffortView` 都是函数
 *   3. 两个渲染函数在给定一个"最小可用 ctx"时返回非空 React 元素
 *      （宿主 React 用桩实现；此测试不校验 JSX 树形状，只防 chunk 加载/
 *       导出被破坏）
 */
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

/** 装载一个 chunk，用给定的 require 桩。 */
function loadChunkWithReact(file, ReactStub) {
  const path = fileURLToPath(new URL(`../${file}`, import.meta.url));
  let descriptor = null;
  const sandbox = {
    console: { warn() {}, log() {}, error() {} },
    window: { __ModuleLoader__: { load(d) { descriptor = d; } } }
  };
  vm.runInNewContext(readFileSync(path, 'utf8'), sandbox, { filename: path });
  if (!descriptor) throw new Error(`chunk not registered: ${file}`);
  return descriptor.factory(id => {
    if (id === 'react') return ReactStub;
    return {};
  });
}

/** 最小 React 桩：`createElement` 返回带 `type` 与 `props` 的对象。 */
const ReactStub = {
  createElement(type, props, ...children) {
    return { type, props: props || {}, children: children.flat() };
  },
  Fragment: Symbol.for('react.fragment'),
  useState: v => [v, () => {}],
  useEffect: () => {},
  useLayoutEffect: () => {},
  useRef: v => ({ current: v }),
  useMemo: fn => fn(),
  useSyncExternalStore: (s, g) => g(),
  Suspense: 'Suspense'
};

test('client.views.js 能被宿主 module loader 装载并导出两个渲染函数', () => {
  const views = loadChunkWithReact('client.views.js', ReactStub);
  if (typeof views.renderModelsView !== 'function') {
    throw new Error('renderModelsView 未导出');
  }
  if (typeof views.renderEffortView !== 'function') {
    throw new Error('renderEffortView 未导出');
  }
});

test('renderModelsView 与 renderEffortView 在最小 ctx 下返回 React 元素', () => {
  const views = loadChunkWithReact('client.views.js', ReactStub);
  const h = ReactStub.createElement;
  const t = key => key;
  const fill = (tpl, vars) => String(tpl).replace(/\{(\w+)\}/g, (w, k) => (k in vars ? String(vars[k]) : w));
  const effortApi = {
    sortEfforts: list => [...(list || [])],
    effortLabel: (e, _t) => e?.name || e?.id || '',
    fillFor: () => '#000',
    trackFor: () => '#000',
    inkFor: () => '#000',
    mixHex: (a, b, t0) => a
  };
  const metrics = {
    rowH: 30, modelH: 36, listMaxH: 320, listPadB: 4, headH: 48,
    searchH: 36, emptyH: 60, secH: 28, padH: 16,
    teamRowH: 34, effortPaneH: 104, teamPaneH: 138
  };

  const baseCtx = {
    P: 'cmes', h, icon: () => null, t, fill, effortApi, metrics,
    ICON: { bolt: 'M0 0' },
    pane: 'effort',
    /* 模型页字段 */
    groups: [], state: { status: 'idle', failures: [] },
    providerModels: [], flatModels: [], activeProvider: null,
    view: 1, subProvider: null, selection: null,
    highlight: 0, setHighlight: () => {}, enterProvider: () => {},
    goBack: () => {}, modelKeyDown: () => {}, searchRef: null,
    query: '', setQuery: () => {}, busy: false, noticeRows: 0,
    chooseModel: () => {},
    /* 强度面板字段 */
    fast: false, setFast: () => {}, tipOn: false, setTipOn: () => {},
    resetTipOn: false, setResetTipOn: () => {}, teamTipOn: false,
    setTeamTipOn: () => {}, fastBtnRef: null, resetRef: null,
    teamInfoBtnRef: null, railRef: null,
    rail: {
      dragging: false, hovered: -1, liveRef: { current: null },
      pointerDown: () => {}, pointerMove: () => {}, finish: () => {},
      cancelDrag: () => {}, keyDown: () => {}, setHovered: () => {}
    },
    setPane: () => {}, team: { supported: false, enabled: false, pending: false, toggle: () => {} },
    locked: false, efforts: [], displayed: null, dark: false,
    index: 0, fraction: 0, sparkles: [], bloomMotes: [], bloom: 0,
    currentLabel: '', modelName: 'stub', disabled: false,
    resetToDefault: () => {}
  };

  const modelsNode = views.renderModelsView(baseCtx);
  if (!modelsNode || !modelsNode.type) throw new Error('renderModelsView 未返回元素');

  const effortNode = views.renderEffortView(baseCtx);
  if (!effortNode || !effortNode.type) throw new Error('renderEffortView 未返回元素');
});