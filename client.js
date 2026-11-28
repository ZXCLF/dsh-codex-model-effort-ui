// Codex 风格的模型/推理强度选择器，替换 DSH 输入框的 model 座位。
// chunk 结构：client.js（装配+主组件）、client.hooks.js（通用 Hook）、
//   client.effort.js（强度纯函数）、client.styles.js（CSS）、client.views.js（渲染函数）
// chunk 之间不能静态 import，只能通过 props 传递模块对象（hooksApi / effortApi / viewsApi / metrics）。

window.__ModuleLoader__.load({
  id: 'dsh-codex-model-effort-ui',
  factory(require) {
    const React = require('react');
    const { createPortal } = require('react-dom');
    const h = React.createElement;
    const { useState, useEffect, useLayoutEffect, useRef, useSyncExternalStore, useMemo, lazy, Suspense } = React;

    const NS = 'dsh-codex-model-effort-ui';
    const P = 'cmes';   // 类名前缀

    /* ------------------------------------------------------------ */
    /* 两个词典必须携带完全相同的键集合 */
    const zh = {
      choose: '选择模型', effort: '推理强度', fast: '1.5 倍速',
      usage: '用量更多', visual: '(仅视觉效果)', reset: '重置为默认',
      warning: '更快消耗使用额度', model: '切换模型', back: '返回',
      loading: '正在加载模型', empty: '没有可用模型',
      unsupported: '此模型未提供推理强度',
      busy: '正在切换', failed: '切换失败',
      unavailable: '此会话不能切换模型',
      search: '搜索模型', noMatch: '没有匹配的模型',
      team: '多团队协作',
      teamDesc: '开启后由多个子代理协同完成当前会话的工作，可在任务面板查看进度',
      teamFailed: '协作开关切换失败',
      levelOne: '{count} 档', levels: '{count} 档',
      noLevels: '该模型不支持推理等级', noLevelsShort: '不支持',
      loadFailed: '{name} 加载失败：{message}',
      resetDesc: '恢复默认推理强度，并关闭 Fast',
      'effort.off': '关闭', 'effort.minimal': '极低', 'effort.low': '轻度',
      'effort.medium': '中', 'effort.high': '高', 'effort.xhigh': '极高',
      'effort.max': 'Ultra'
    };
    const en = {
      choose: 'Select model', effort: 'Reasoning effort', fast: '1.5x speed',
      usage: 'Uses more quota', visual: '(Visual only)', reset: 'Reset to default',
      warning: 'Consumes usage quota faster', model: 'Switch model', back: 'Back',
      loading: 'Loading models', empty: 'No available models',
      unsupported: 'This model provides no reasoning effort levels',
      busy: 'Switching', failed: 'Selection failed',
      unavailable: 'Model selection unavailable',
      search: 'Search models', noMatch: 'No matching models',
      team: 'Agent Teams',
      teamDesc: 'Let subagents work on this session together; progress appears in the task panel',
      teamFailed: 'Could not switch Agent Teams',
      levelOne: '{count} level', levels: '{count} levels',
      noLevels: 'No reasoning levels for this model', noLevelsShort: 'Unsupported',
      loadFailed: '{name} failed to load: {message}',
      resetDesc: 'Restore the default reasoning effort and turn Fast off',
      'effort.off': 'Off', 'effort.minimal': 'Minimal', 'effort.low': 'Light',
      'effort.medium': 'Medium', 'effort.high': 'High', 'effort.xhigh': 'Extra High',
      'effort.max': 'Ultra'
    };
    function fill(template, vars) {
      return String(template).replace(/\{(\w+)\}/g, (whole, key) =>
        Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : whole);
    }

    function isDarkNow() {
      try {
        return typeof document !== 'undefined'
          && document.body != null
          && document.body.hasAttribute('data-ds-dark-theme') === true;
      } catch { return false; }
    }
    function subscribeTheme(notify) {
      if (typeof MutationObserver === 'undefined' || typeof document === 'undefined'
        || document.body == null) return () => {};
      const mo = new MutationObserver(notify);
      mo.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] });
      return () => mo.disconnect();
    }
    function useDarkTheme() {
      return useSyncExternalStore(subscribeTheme, isDarkNow, () => false);
    }

    /* ------------------------------------------------------------ */
    const ICON = {
      chevron: 'm9 18 6-6-6-6',
      down: 'm6 9 6 6 6-6',
      check: 'm20 6-11 11-5-5',
      reset: 'M3 11a9 9 0 1 1 2.6 7M3 4v7h7',
      info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 7.4v.01',
      search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4',
      model: 'M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
      bolt: 'M14.4 2Q16 .2 15.8 2.5L15.1 8.5H20.5Q22 8.5 21 9.8L10.7 21.7Q9 23.4 9.2 21.2L10 14.2H4.2Q2.6 14.2 3.6 12.9L14.4 2Z'
    };
    function icon(name, cls) {
      return h('svg', {
        className: cls || `${P}-icon`, viewBox: '0 0 24 24', 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7,
        strokeLinecap: 'round', strokeLinejoin: 'round'
      }, h('path', { d: ICON[name] || ICON.chevron }));
    }

    /* 焦点陷阱：弹层是 role="dialog"，Tab 不该走出它落到背景页上 */
    const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
    function trapFocus(section, event) {
      if (event.key !== 'Tab') return;
      const nodes = Array.from(section.querySelectorAll(FOCUSABLE))
        .filter(el => !el.closest(`.${P}-pane.hidden`) && (el.offsetWidth > 0 || el.offsetHeight > 0));
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = section.ownerDocument.activeElement;
      if (event.shiftKey) {
        if (active === first || !section.contains(active)) { event.preventDefault(); last.focus({ preventScroll: true }); }
      } else if (active === last || !section.contains(active)) {
        event.preventDefault(); first.focus({ preventScroll: true });
      }
    }
    function Selector(props) {
      return typeof props.useProjection === 'function'
        ? h(TeamProjectionBridge, props)
        : h(SelectorImpl, props);
    }

    /* 只在宿主提供 `useProjection` 时挂载：这里对它的调用是无条件的 */
    function TeamProjectionBridge(props) {
      const teamMode = props.useProjection('agentTeam');
      return h(SelectorImpl, { ...props, teamMode });
    }

    /* ============================================================ */

    /* 弹层与 tooltip 都通过 createPortal 渲染到 document.body（见 render 处 */

    /* 弹出面板的定位、高度余量与外部关闭 / Escape */

    /* Fast 开关的按会话持久化：内存镜像负责同一运行期，localStorage 负责 */

    /* 选择提交的串行化：同一时刻只发一次请求，后续选择合并为最新值 */

    /* Agent Teams 开关：能力门控 + 写入 + 失败上报 */
    function SelectorImpl({ directory, load, select, available, locked, t, sessionId, setTeamMode, teamMode, css, metrics, effortApi, hooksApi, viewsApi }) {
      const state = useSyncExternalStore(
        fn => directory.subscribe(fn),
        () => directory.getSnapshot()
      );

      const [open, setOpen] = useState(false);
      const [pane, setPane] = useState('effort');
      const [preview, setPreview] = useState(null);
      const [message, setMessage] = useState(false);
      const [error, setError] = useState('');
      const [query, setQuery] = useState('');
      const [highlight, setHighlight] = useState(0);
      /* tooltip 的可见性现在由状态驱动，而不再是 `:hover` CSS：tooltip */
      const [tipOn, setTipOn] = useState(false);
      const [teamTipOn, setTeamTipOn] = useState(false);
      const [resetTipOn, setResetTipOn] = useState(false);
      const [bloom, setBloom] = useState(0);
      const [view, setView] = useState(1);
      const [subProvider, setSubProvider] = useState(null);
      const rootRef = useRef(null);
      const popupRef = useRef(null);
      const railRef = useRef(null);
      const triggerRef = useRef(null);
      const searchRef = useRef(null);
      const tipRef = useRef(null);
      const fastBtnRef = useRef(null);
      const resetRef = useRef(null);
      const resetTipRef = useRef(null);
      const teamTipRef = useRef(null);
      const teamInfoBtnRef = useRef(null);
      const previewRef = useRef(null);
      const mountedRef = useRef(true);
      const timersRef = useRef([]);
      const latest = useRef({});
      const seenIndexRef = useRef(null);

      /* ---------- 派生目录状态 ---------- */
      const selection = state.pending || state.current;
      const groups = state.groups || [];
      const group = groups.find(g => g.id === selection?.provider);
      const model = group?.models.find(m => m.id === selection?.model);
      const efforts = effortApi.sortEfforts(model?.reasoning?.efforts);
      const savedEffort = selection?.reasoningEffort ?? model?.reasoning?.defaultEffort;
      const displayed = preview ?? savedEffort;
      const index = Math.max(0, efforts.findIndex(e => e.id === displayed));
      const fraction = efforts.length > 1 ? index / (efforts.length - 1) : 0;
      const peak = effortApi.isPeakId(displayed);
      const dark = useDarkTheme();
      const modelName = model?.name || selection?.model || t('choose');
      const disabled = Boolean(locked || !available);
      const tipShown = tipOn && open && pane === 'effort';
      const teamTipShown = teamTipOn && open && pane === 'effort';
      const resetTipShown = resetTipOn && open && pane === 'effort';

      /* 意图层 + 3 个内部 Hook（useSelectionCommit / useTeamToggle / useRai */
      const controller = hooksApi.useEffortController({
        state, selection, model, groups, load, available, disabled, error, setError,
        sessionId, teamMode, setTeamMode, t, select,
        open, setOpen, pane, setPane, preview, setPreview, message, setMessage,
        query, setQuery, highlight, setHighlight, tipOn, setTipOn,
        teamTipOn, setTeamTipOn, resetTipOn, setResetTipOn,
        bloom, setBloom, view, setView, subProvider, setSubProvider,
        efforts, savedEffort, displayed, index, fraction, peak, dark, modelName,
        rootRef, popupRef, railRef, triggerRef, searchRef,
        tipRef, fastBtnRef, resetRef, resetTipRef, teamTipRef, teamInfoBtnRef,
        previewRef, mountedRef, timersRef, latest, seenIndexRef,
        effortApi
      });
      const {
        fast, setFast, team, busy, rail, room, primeRoom,
        activeProvider, providerModels, flatModels,
        resetToDefault, chooseModel, close,
        enterProvider, goBack, modelKeyDown
      } = controller;

      /* tooltip 定位：⚡ / ↻ / 团队 三个按钮各自的提示 */
      hooksApi.useAnchoredTip(tipShown, fastBtnRef, tipRef, 120, 44);
      hooksApi.useAnchoredTip(teamTipShown, teamInfoBtnRef, teamTipRef, 220, 60);
      hooksApi.useAnchoredTip(resetTipShown, resetRef, resetTipRef, 140, 48);

      /* 模型页打开时聚焦搜索框 */
      useLayoutEffect(() => {
        if (open && pane === 'models' && searchRef.current) searchRef.current.focus({ preventScroll: true });
      }, [open, pane]);

      /* 星尘 / 绽放粒子：一次生成本次会话使用的随机分布 */
      const sparkles = useMemo(() => effortApi.buildSparkles(22), [effortApi]);
      const bloomMotes = useMemo(() => effortApi.buildBloom(effortApi.BLOOM_COUNT), [effortApi]);

      /* ---------- 加载副作用 ---------- */
      useEffect(() => { if (available) load(); }, [available, load]);

      useEffect(() => {
        mountedRef.current = true;
        const timers = timersRef.current;
        return () => {
          mountedRef.current = false;
          timers.forEach(clearTimeout);
        };
      }, [timersRef]);

      /* ---------- 渲染 ---------- */

      /* `latest` 供 Escape 处理器读取"最近一次提交"的面板状态 */
      useLayoutEffect(() => {
        latest.current = { fast, peak, pane, efforts, index, savedEffort, view };
      });

      /* 模型页打开时聚焦搜索框 */
      useLayoutEffect(() => {
        if (open && pane === 'models' && searchRef.current) searchRef.current.focus({ preventScroll: true });
      }, [open, pane]);

      useEffect(() => { setHighlight(0); }, [query, pane, view]);

      /* ---------- 渲染 ---------- */
      const currentLabel = efforts.length
        ? (effortApi.effortLabel(efforts[index], t) || t('effort'))
        : '';
      const triggerLabel = effortApi.effortLabel(efforts.find(e => e.id === savedEffort), t);
      const status = error || (state.status === 'error' ? t('failed') : '');
      /* N 档标签：单档时走单数模板，避免英文出现 “1 levels” */
      // const levelText = n => fill(t(n === 1 ? 'levelOne' : 'levels'), { count: n });
      const ROW_H = metrics.rowH, MODEL_H = metrics.modelH, LIST_MAX_H = metrics.listMaxH, LIST_PAD_B = metrics.listPadB;
      const HEAD_H = metrics.headH, SEARCH_H = metrics.searchH, EMPTY_H = metrics.emptyH, SEC_H = metrics.secH, PAD = metrics.padH;
      const noticeRows = (state.failures?.length ?? 0);
      const noticeH = noticeRows > 0
        ? Math.min(noticeRows, 4) * 30 + (groups.length === 0 ? 8 : 4)
        : (groups.length === 0 ? EMPTY_H : 0);

      let menuHeight;
      if (view !== 2 || !activeProvider) {
        menuHeight = PAD + Math.max(44, SEC_H + groups.length * ROW_H + noticeH);
      } else {
        const n = providerModels.length;
        const listH = n === 0
          ? EMPTY_H + LIST_PAD_B
          : Math.min(n * MODEL_H + LIST_PAD_B, LIST_MAX_H);
        menuHeight = PAD + Math.max(44, HEAD_H + SEARCH_H + listH);
      }
      const roomAbove = room > 0
        ? room
        : (typeof window === 'undefined' ? Infinity : Math.max(120, window.innerHeight - 52));
      const cappedHeight = Math.min(menuHeight, roomAbove);

      /* 错误提示行：原先用 bottom 锚定，会在「无推理档位」时压住 */
      const statusTop = 8;

      const classes = [
        `${P}-popover`,
        !open ? 'closed' : '',
        peak ? 'peak' : '',
        fast ? 'fast-mode' : '',
        message ? 'message' : ''
      ].filter(Boolean).join(' ');

      /* --- 模型页：交给 client.views.js 的 renderModelsView 渲染 --- */
      const modelsView = viewsApi.renderModelsView({
        P, h, icon, t, fill, effortApi,
        groups, state, providerModels, flatModels, activeProvider,
        view, subProvider, selection, highlight, setHighlight,
        enterProvider, goBack, modelKeyDown, searchRef, query, setQuery,
        busy, noticeRows, chooseModel, pane
      });

      /* --- 强度面板：交给 client.views.js 的 renderEffortView 渲染 --- */
      const effortView = viewsApi.renderEffortView({
        P, h, icon, t, effortApi, metrics, ICON,
        pane, fast, setFast, tipOn, setTipOn, resetTipOn, setResetTipOn,
        teamTipOn, setTeamTipOn, fastBtnRef, resetRef, teamInfoBtnRef,
        railRef, rail, setPane, team, busy, locked,
        efforts, displayed, dark, index, fraction,
        sparkles, bloomMotes, bloom, currentLabel, modelName,
        disabled, resetToDefault
      });

      /* 浮层（弹出面板 + tooltip）portal 到 document.body */
      const overlay = h(React.Fragment, null,
        h('section', {
          className: classes, ref: popupRef, role: 'dialog',
          'aria-label': pane === 'models' ? t('model') : t('effort'),
          'aria-hidden': open ? undefined : 'true', inert: !open ? '' : undefined,
          onKeyDown: open ? event => trapFocus(popupRef.current, event) : undefined,
          style: {
            [`--${P}-height`]: `${pane === 'models' ? cappedHeight : (team.supported ? metrics.teamPaneH : metrics.effortPaneH)}px`,
            [`--${P}-ink`]: effortApi.inkFor(displayed, dark)
          }
        },
          modelsView,
          effortView,
          busy ? h('div', { className: `${P}-sr`, role: 'status' }, t('busy')) : null,
          status ? h('div', { className: `${P}-status`, role: 'alert', style: { position: 'absolute', left: 12, right: 12, top: statusTop, color: 'var(--dsw-alias-state-error-primary)' } },
            h('span', null, status)) : null),
        h('span', {
          role: 'tooltip', id: `${P}-reset-tip`,
          className: `${P}-tip ${P}-resetTip${resetTipShown ? ' show' : ''}`,
          ref: resetTipRef, 'aria-hidden': resetTipShown ? undefined : 'true'
        },
          h('span', { className: `${P}-tipTitle` }, t('reset')),
          h('span', null, t('resetDesc'))),
        h('span', {
          role: 'tooltip', id: `${P}-fast-tip`,
          className: `${P}-tip${tipShown ? ' show' : ''}`,
          ref: tipRef, 'aria-hidden': tipShown ? undefined : 'true'
        },
          h('span', { className: `${P}-tipTitle` }, t('fast')),
          h('span', null, t('usage')),
          h('span', { className: `${P}-sr` }, t('visual'))),
        h('span', {
          role: 'tooltip', id: `${P}-team-tip`,
          className: `${P}-tip ${P}-teamTip${teamTipShown ? ' show' : ''}`,
          ref: teamTipRef, 'aria-hidden': teamTipShown ? undefined : 'true'
        },
          h('span', { className: `${P}-tipTitle` }, t('team')),
          h('span', null, t('teamDesc'))));

      return h('div', { className: `${P}-root`, ref: rootRef },
        h('style', null, css),
        h('button', {
          className: `${P}-trigger${effortApi.isPeakId(savedEffort) ? ' peak' : ''}${fast ? ' fast' : ''}`,
          ref: triggerRef, disabled,
          'aria-label': `${modelName} ${triggerLabel}`.trim(),
          'aria-expanded': open, 'aria-haspopup': 'dialog', 'aria-busy': busy,
          style: { [`--${P}-ink`]: effortApi.inkFor(savedEffort, dark) },
          onClick: () => {
            if (open) close();
            else {
              /* 打开前先量一次可用高度，首帧就是正确值，不会高度弹跳 */
              primeRoom();
              setPane(model ? 'effort' : 'models');
              setOpen(true);
              load();
            }
          }
        },
          /* ⚡ 图标常驻渲染（不再 `fast ? … : null` 条件挂载），仅用 CSS 切换 */
          h('svg', { className: `${P}-bolt`, viewBox: '0 0 24 24', 'aria-hidden': true }, h('path', { d: ICON.bolt })),
          h('span', { className: `${P}-compact` }, icon('model')),
          h('span', { className: `${P}-caption` },
            modelName),
          triggerLabel
            ? h('span', { className: `${P}-triggerEffort` }, triggerLabel)
            : null,
          icon('down', `${P}-chev`)),

        /* 浮层 portal 到 body：脱离 composerSeat 的 will-change 包含块与 */
        createPortal(overlay, document.body));
    }

    /* 懒加载样式表分块（client.styles.js） */
    const SelectorBody = lazy(async () => {
      /* 四个分块按序加载： */
      try {
        const styles = await require.async('./client.styles.js');
        const effort = await require.async('./client.effort.js');
        const hooks = await require.async('./client.hooks.js');
        const views = await require.async('./client.views.js');
        const css = styles.css(P, styles.METRICS);
        return {
          default: props => h(Selector, {
            ...props, css, metrics: styles.METRICS,
            effortApi: effort, hooksApi: hooks, viewsApi: views
          })
        };
      } catch (cause) {
        console.warn(`${NS}: failed to load client chunks`, cause);
        return { default: () => null };
      }
    });
    function SelectorLazy(props) {
      return h(Suspense, { fallback: null }, h(SelectorBody, props));
    }

    /* ============================================================ */
    return {
      inject: ['slots', 'modelDirectories', 'sessions', 'locale', 'remote', 'remote.session'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }));
        let setTeamEnabled = null;
        try {
          if (typeof ctx.inject === 'function') {
            ctx.inject(['remote', 'remote.agentTeams'], (scope) => {
              setTeamEnabled = (sessionId, enabled) => scope.remote.agentTeams.setEnabled(sessionId, enabled);
            });
          }
        } catch {
        }

        ctx.slots.inject('conversation.input.model', () => ctx.slots.register({
          name: 'conversation.input.model',
          locale: NS,
          priority: -1,
          inject(sessionId) {
            const directory = ctx.modelDirectories.directoryFor(sessionId);
            const available = ctx.sessions.subagentAddress(sessionId) === undefined;
            return {
              available,
              sessionId,
              directory: directory.store,
              load: () => { if (available) directory.load().catch(() => {}); },
              select: sel => (available ? directory.select(sel) : Promise.resolve(undefined)),
              setTeamMode: enabled => (setTeamEnabled
                ? setTeamEnabled(sessionId, enabled)
                /* 不携带报文：组件会回退到本地化的 `teamFailed` 文案 */
                : Promise.resolve({ ok: false }))
            };
          }
        }, SelectorLazy));
      }
    };
  }
});
