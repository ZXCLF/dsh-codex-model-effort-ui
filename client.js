/**
 * Codex 模型 + 推理强度选择器 —— 客户端（Web）打包文件。
 *
 * 用 Codex 风格的弹出面板替换 DSH 紧凑的 `conversation.input.model` 座位，
 * 面板包含两个页面：
 *
 *   - `models`  —— 按提供方分组的模型列表（Codex 列表样式）
 *   - `effort`  —— 像素级复刻的推理强度滑杆
 */

window.__ModuleLoader__.load({
  id: 'dsh-codex-model-effort-ui',
  factory(require) {
    const React = require('react');
    const { createPortal } = require('react-dom');
    const h = React.createElement;
    const { useState, useEffect, useLayoutEffect, useRef, useSyncExternalStore, useMemo, lazy, Suspense } = React;

    const NS = 'dsh-codex-model-effort-ui';
    const P = 'cmes';   // 类名前缀

    /* ------------------------------------------------------------------ *
     * 文案
     * ------------------------------------------------------------------ */
    /* 两个词典必须携带完全相同的键集合。强度标签也放在这里
     * 语言时强度阶梯会实时重新本地化——无需刷新，也无需重新挂载。 */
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
    /** 组件树使用的响应式深色模式标志。 */
    function useDarkTheme() {
      return useSyncExternalStore(subscribeTheme, isDarkNow, () => false);
    }

    /* ------------------------------------------------------------------ *
     * 图标（手绘路径；不含第三方资源）
     * ------------------------------------------------------------------ */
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

    /* 焦点陷阱：弹层是 role="dialog"，Tab 不该走出它落到背景页上。
     * 在弹层打开期间拦下 Tab，在「首个 / 末个」可聚焦元素处掉头循环，
     * 把焦点始终圈在弹层内。只处理 Tab，其余按键（方向键 / Enter /
     * Escape）原样放行，不与滑轨、搜索框、模型列表的键盘逻辑抢事件。
     * 宿主若注入了自己的陷阱，这里只是冗余兜底；未注入时补齐缺口。 */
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

    /* ------------------------------------------------------------------ *
     * Fast 开关 —— 按会话持久化
     * 本插件是 fail-open 的，因此每次存储访问都有保护：失败只损失重启后
     * 的恢复，绝不会影响输入框。
     * ------------------------------------------------------------------ */
    const FAST_STORE_PREFIX = 'dsh.codex-effort-selector.fast.v1.';
    const fastMemory = new Map();
    function readFast(sessionId) {
      if (!sessionId) return false;
      if (fastMemory.has(sessionId)) return fastMemory.get(sessionId);
      try {
        if (typeof localStorage === 'undefined') return false;
        return localStorage.getItem(FAST_STORE_PREFIX + sessionId) === '1';
      } catch { return false; }
    }
    function writeFast(sessionId, on) {
      if (!sessionId) return;
      fastMemory.set(sessionId, on);
      try {
        if (typeof localStorage === 'undefined') return;
        localStorage.setItem(FAST_STORE_PREFIX + sessionId, on ? '1' : '0');
      } catch { /* 存储被禁用 —— 内存镜像仍然保留该值 */ }
    }

    function Selector(props) {
      return typeof props.useProjection === 'function'
        ? h(TeamProjectionBridge, props)
        : h(SelectorImpl, props);
    }

    /* 只在宿主提供 `useProjection` 时挂载：这里对它的调用是无条件的。 */
    function TeamProjectionBridge(props) {
      const teamMode = props.useProjection('agentTeam');
      return h(SelectorImpl, { ...props, teamMode });
    }

    /* ================================================================== *
     * 可复用的定位 / 状态 Hook
     * ================================================================== */

    /* 弹层与 tooltip 都通过 createPortal 渲染到 document.body（见 render 处
     * 的说明），因此它们的 position:fixed 恒相对视口解析——不必再测量包含块，
     * 直接写视口坐标即可。 */
    function positionAbove(anchor, tip, fallbackW, fallbackH) {
      if (!anchor || !tip) return;
      const r = anchor.getBoundingClientRect();
      const tw = tip.offsetWidth || fallbackW;
      const th = tip.offsetHeight || fallbackH;
      const left = Math.max(8, Math.min(r.left + r.width / 2 - tw / 2, window.innerWidth - tw - 8));
      const top = Math.max(8, r.top - th - 7);
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    }

    function useAnchoredTip(shown, anchorRef, tipRef, fallbackW, fallbackH) {
      useLayoutEffect(() => {
        if (!shown) return;
        const place = () => positionAbove(anchorRef.current, tipRef.current, fallbackW, fallbackH);
        place();
        window.addEventListener('resize', place);
        document.addEventListener('scroll', place, true);
        return () => {
          window.removeEventListener('resize', place);
          document.removeEventListener('scroll', place, true);
        };
      }, [shown, anchorRef, tipRef, fallbackW, fallbackH]);
    }

    /* 弹出面板的定位、高度余量与外部关闭 / Escape。
     * 回调经 ref 读取，监听器只随 open 重绑一次，避免闭包过期。 */
    function usePopoverLayout({ open, rootRef, popupRef, triggerRef, onOutside, onEscape }) {
      const [room, setRoom] = useState(0);
      const handlersRef = useRef({ onOutside, onEscape });
      useLayoutEffect(() => { handlersRef.current = { onOutside, onEscape }; });

      /* 把触发按钮对齐到弹层：直接写视口 top/left，并回写高度余量。
       * 只读 ref 与 window，因此是引用稳定的——既能被下面的 layout effect
       * 绑定到事件上，也能被 `primeRoom` 在打开前直接调用，把首帧的
       * top/left 一并预置（否则首帧会用 CSS 里的回退坐标画一帧再跳正）。 */
      const align = React.useCallback(() => {
        const trigger = triggerRef.current?.getBoundingClientRect();
        const popup = popupRef.current;
        if (!trigger || !popup || !popup.isConnected) return;
        const width = Math.min(272, window.innerWidth - 24);
        const left = Math.max(12, Math.min((trigger.left + trigger.right - width) / 2, window.innerWidth - width - 12));
        /* 弹出面板 portal 到 body，position:fixed 恒相对视口，所以直接用
         * 视口坐标：面板底边停在触发按钮上方 8px。 */
        popup.style.setProperty(`--${P}-left`, `${left}px`);
        popup.style.setProperty(`--${P}-top`, `${Math.max(12, trigger.top - popup.offsetHeight - 8)}px`);
        /* 触发按钮上方的空间：驱动高度钳制，同时写回 state，让 render
         * 不必自己读布局。 */
        const roomAbove = Math.max(120, trigger.top - 20);
        popup.style.setProperty(`--${P}-room`, `${roomAbove}px`);
        setRoom(prev => (prev === roomAbove ? prev : roomAbove));
      }, [popupRef, triggerRef]);

      useLayoutEffect(() => {
        if (!open) return;
        let frame = 0;
        function outside(event) {
          /* 弹出面板 portal 到 body，已不在 `.cmes-root` 之内：外部点击判定
           * 必须把面板与触发按钮一并视为「内部」，否则点面板自身会把它关掉。 */
          const target = event.target;
          if (rootRef.current?.contains(target)) return;
          if (popupRef.current?.contains(target)) return;
          if (target instanceof Node && triggerRef.current?.contains(target)) return;
          handlersRef.current.onOutside(event);
        }
        function escape(event) {
          if (event.key !== 'Escape') return;
          handlersRef.current.onEscape(event);
        }
        function resized() {
          cancelAnimationFrame(frame);
          const until = performance.now() + 500;
          const settle = () => { align(); if (performance.now() < until) frame = requestAnimationFrame(settle); };
          frame = requestAnimationFrame(settle);
        }
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape, true);
        window.addEventListener('resize', resized);
        document.addEventListener('scroll', align, true);
        /* 输入区是多行的：换行 / 贴图 / 切会话会让触发按钮在**既不产生 window
         * resize、也未必冒泡出 scroll 事件**的情况下移动，而弹层的 top 是
         * 打开那一刻按 trigger.top 算死的——按钮一动弹层不跟，于是相对按钮
         * 上浮或下沉。用一个观察器盯住触发按钮的定位祖先（`offsetParent`，
         * 正是那条 overflow:auto/hidden 的输入区链）与触发按钮本身：它们的
         * 盒子尺寸一变（输入区长高、滚动条出现/消失、外框平移）就重跑
         * `align`，把弹层重新锚定到当前按钮位置。观察器回调在绘制前触发，
         * 因此漂移不会先画出来再纠正。
         *
         * 已知残留缺口：ResizeObserver 只对「盒子尺寸变化」敏感。若按钮因
         * 某祖先的 CSS transform / 主动画被整体平移，而所有被观察盒子尺寸
         * 都没变，观察器不会响——这类纯位移只能靠 IntersectionObserver 或
         * rAF 轮询兜底，但对一个 fail-open 插件而言过重，故刻意不引入。
         * scroll（capture）与 window resize 监听仍覆盖绝大多数实际场景。 */
        let observer = null;
        if (typeof ResizeObserver === 'function') {
          observer = new ResizeObserver(() => align());
          const anchor = triggerRef.current?.offsetParent;
          if (anchor) observer.observe(anchor);
          if (triggerRef.current) observer.observe(triggerRef.current);
          /* 弹层自身也要观察：面板高度带 `.2s` 过渡，切换 pane（强度 <-> 模型列表）
           * 时高度会动画变化，而 top 是按当时的 offsetHeight 算死的。只盯触发按钮
           * 的话，高度一长弹层底边就往下压过触发按钮（实测 gap 变 -32px）。观察
           * 弹层后，动画每一帧高度一变就重算 top，底边始终钉在按钮上方 8px。 */
          if (popupRef.current) observer.observe(popupRef.current);
        }
        align();
        return () => {
          document.removeEventListener('pointerdown', outside);
          document.removeEventListener('keydown', escape, true);
          window.removeEventListener('resize', resized);
          document.removeEventListener('scroll', align, true);
          if (observer) observer.disconnect();
          cancelAnimationFrame(frame);
        };
      }, [open, align, rootRef, popupRef, triggerRef]);

      /* 打开前先量一次：首帧就有正确的高度 **和位置**，不会先回退到 CSS 里的
       * 回退坐标（left:12 / top:auto）再跳变。 */
      function primeRoom() {
        align();
      }
      return { room, primeRoom };
    }

    /* Fast 开关的按会话持久化：内存镜像负责同一运行期，localStorage 负责
     * 跨重启；每次存储访问都有保护（插件保持 fail-open）。 */
    function useFastPreference(sessionId) {
      const [fast, setFastState] = useState(() => readFast(sessionId));
      const fastRef = useRef(fast);
      const sessionRef = useRef(sessionId);
      useLayoutEffect(() => { fastRef.current = fast; }, [fast]);
      /* 宿主复用组件实例切换会话时，采纳新会话的偏好；真正的重新挂载已由
       * useState 初始化器完成，此时观察不到变化。 */
      useEffect(() => {
        if (sessionRef.current === sessionId) return;
        sessionRef.current = sessionId;
        const stored = readFast(sessionId);
        fastRef.current = stored;
        setFastState(stored);
      }, [sessionId]);
      /* 写穿：接受值或更新函数，与它所包裹的 setState 行为一致。 */
      function setFast(next) {
        const value = typeof next === 'function' ? next(fastRef.current) : next;
        if (value === fastRef.current) return;
        fastRef.current = value;
        setFastState(value);
        writeFast(sessionId, value);
      }
      return [fast, setFast];
    }

    /* 选择提交的串行化：同一时刻只发一次请求，后续选择合并为最新值。 */
    function useSelectionCommit({ select, disabled, t, onError, onSettled, mountedRef }) {
      const [busy, setBusy] = useState(false);
      const pendingRef = useRef(null);
      const busyRef = useRef(false);

      async function commit(next) {
        if (disabled || !next) return;
        pendingRef.current = next;
        if (busyRef.current) return;
        busyRef.current = true;
        setBusy(true);
        onError('');
        try {
          while (pendingRef.current) {
            const want = pendingRef.current;
            pendingRef.current = null;
            const result = await select(want);
            if (result && !result.ok) throw new Error(result.error?.message || t('failed'));
            if (result === undefined) throw new Error(t('unavailable'));
          }
        } catch (cause) {
          pendingRef.current = null;
          if (mountedRef.current) onError(cause?.message || t('failed'));
        } finally {
          busyRef.current = false;
          if (mountedRef.current) {
            setBusy(false);
            onSettled();
          }
        }
      }
      return { busy, busyRef, commit };
    }

    /* Agent Teams 开关：能力门控 + 写入 + 失败上报。投影由桥接组件传入。 */
    function useTeamToggle({ teamMode, setTeamMode, available, t, onError, mountedRef }) {
      const [pending, setPending] = useState(false);
      const supported = teamMode !== undefined
        && teamMode !== null
        && typeof setTeamMode === 'function'
        && available;
      const enabled = supported && teamMode.enabled === true;

      function toggle(next) {
        if (!supported || pending) return;
        setPending(true);
        onError('');
        Promise.resolve(setTeamMode(next)).then((result) => {
          const failure = result && result.ok === false
            ? ((result.error && result.error.message) || t('teamFailed'))
            : null;
          if (failure) onError(failure);
        }, (cause) => {
          onError(cause instanceof Error ? cause.message : String(cause));
        }).finally(() => { if (mountedRef.current) setPending(false); });
      }
      return { supported, enabled, pending, toggle };
    }

    function useRailDrag({ railRef, efforts, index, disabled, onMove, onPick, onCancel, U }) {
      const [dragging, setDragging] = useState(false);
      const [hovered, setHovered] = useState(-1);
      const dragRef = useRef(false);
      const pointerRef = useRef(null);
      const liveRef = useRef(null);
      const dragStartIndexRef = useRef(0);
      const lastAppliedRef = useRef(null);
      const apiRef = useRef({});

      /* 指针映射与吸附比例都在 effort 分块里，用真实滑轨矩形调用，便于单测。 */
      const railBox = () => railRef.current?.getBoundingClientRect();
      function fractionAt(clientX) {
        return U.fractionAt(clientX, railBox());
      }
      function nearestIndex(clientX) {
        return U.nearestIndex(clientX, railBox(), efforts.length, index);
      }
      function paintLive(frac) {
        railRef.current?.style.setProperty(`--${P}-pos`, String(frac));
      }
      function stopFraction(i) {
        return U.stopFraction(i, efforts.length);
      }
      /* 强制把圆钮放到档位上，绕过 React 对相同状态的跳过渲染。 */
      function snapLive(i) {
        railRef.current?.style.setProperty(`--${P}-pos`, String(stopFraction(i)));
      }

      /* 只有一个地方把指针位置应用到滑轨：按压与文档级 move 都走这里。 */
      function applyPointer(clientX) {
        const frac = fractionAt(clientX);
        liveRef.current = frac;
        paintLive(frac);
        const i = Math.round(frac * (efforts.length - 1));
        const id = efforts[i]?.id;
        if (id && id !== lastAppliedRef.current) {
          lastAppliedRef.current = id;
          onMove(id);
        }
      }

      function pointerDown(event) {
        /* 刻意不受 busy 门控：进行中的提交绝不能让滑轨不可抓握；提交会合并，
         * 因此期间开始的拖拽直接取代它。 */
        if (disabled || efforts.length < 2) return;
        /* 抑制原生拖放/文本选择，它们会触发 pointercancel 杀死手势。 */
        event.preventDefault();
        railRef.current?.focus({ preventScroll: true });
        /* 指针捕获只是便利手段：手势由文档级监听器掌管。 */
        try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* 非致命 */ }
        dragRef.current = true;
        pointerRef.current = event.pointerId;
        dragStartIndexRef.current = index;
        lastAppliedRef.current = null;
        setDragging(true);
        setHovered(-1);
        applyPointer(event.clientX);
      }

      /* 仅作悬停反馈；拖拽分支在文档级监听器里。 */
      function pointerMove(event) {
        if (dragRef.current) return;
        const i = nearestIndex(event.clientX);
        const box = railRef.current?.getBoundingClientRect();
        if (!box) return;
        const tickX = box.left + 15 + i / Math.max(1, efforts.length - 1) * (box.width - 30);
        setHovered(Math.abs(event.clientX - tickX) < 10 && i !== index ? i : -1);
      }

      function finish(event) {
        if (!dragRef.current) return;
        dragRef.current = false;
        pointerRef.current = null;
        setDragging(false);
        liveRef.current = null;
        lastAppliedRef.current = null;
        const known = event != null && Number.isFinite(event.clientX);
        const i = known ? nearestIndex(event.clientX) : index;
        snapLive(i);
        const target = efforts[i] ?? efforts[index];
        if (target) onPick(target.id);
      }

      /* 取消的拖拽回滚到按压时记录的档位（不提交）。 */
      function cancelDrag() {
        if (!dragRef.current) return;
        dragRef.current = false;
        pointerRef.current = null;
        setDragging(false);
        liveRef.current = null;
        lastAppliedRef.current = null;
        /* 展示层回滚（预览、峰值提示）由调用方负责，Hook 只管手势与吸附。 */
        onCancel();
        snapLive(dragStartIndexRef.current);
      }

      function keyDown(event) {
        let next = index;
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next++;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next--;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = efforts.length - 1;
        else return;
        event.preventDefault();
        const i = Math.max(0, Math.min(efforts.length - 1, next));
        /* 键盘移动本就落在档位上，仍显式吸附，避免同一次跳过渲染留下旧位置。 */
        snapLive(i);
        const target = efforts[i];
        if (target) onPick(target.id);
      }

      useLayoutEffect(() => {
        apiRef.current = { applyPointer, finish, cancelDrag };
      });
      useEffect(() => {
        const owns = e => pointerRef.current === null || e.pointerId === pointerRef.current;
        const move = e => { if (owns(e) && dragRef.current) apiRef.current.applyPointer(e.clientX); };
        const up = e => { if (owns(e) && dragRef.current) apiRef.current.finish(e); };
        const cancel = e => { if (owns(e) && dragRef.current) apiRef.current.cancelDrag(); };
        /* 窗口外释放不会到达文档；焦点丢失是唯一信号，手势不能一直锁死。 */
        const blur = () => { if (dragRef.current) apiRef.current.finish(); };
        document.addEventListener('pointermove', move, true);
        document.addEventListener('pointerup', up, true);
        document.addEventListener('pointercancel', cancel, true);
        window.addEventListener('blur', blur);
        return () => {
          document.removeEventListener('pointermove', move, true);
          document.removeEventListener('pointerup', up, true);
          document.removeEventListener('pointercancel', cancel, true);
          window.removeEventListener('blur', blur);
        };
      }, []);

      /* liveRef 在拖拽期间持有 paintLive 写入的**连续**比例（非档位吸附值）。
       * React 渲染滑轨 style 时若正在拖拽就读它，使两条 --pos 写入路径
       * （paintLive 的 DOM 直写 与 React 的 style prop）写出同一个连续值——
       * 否则越过档位阈值的那一帧 React 会把 --pos 改写回吸附位，圆钮偏离
       * 指针半个档距再弹回（与「拖动期间无吸附跟随」的设计相矛盾）。 */
      return { dragging, hovered, setHovered, pointerDown, pointerMove, finish, cancelDrag, keyDown, liveRef };
    }

    function SelectorImpl({ directory, load, select, available, locked, t, sessionId, setTeamMode, teamMode, css, M, U }) {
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
      /* tooltip 的可见性现在由状态驱动，而不再是 `:hover` CSS：tooltip
       * 必须位于弹出面板之外，以逃出 backdrop-filter 的包含块，因此它不再
       * 是 ⚡ 按钮的后代，任何后代选择器都无法选中它（完整诊断见 CSS 块）。 */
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
      const efforts = U.sortEfforts(model?.reasoning?.efforts);
      const savedEffort = selection?.reasoningEffort ?? model?.reasoning?.defaultEffort;
      const displayed = preview ?? savedEffort;
      const index = Math.max(0, efforts.findIndex(e => e.id === displayed));
      const fraction = efforts.length > 1 ? index / (efforts.length - 1) : 0;
      const peak = U.isPeakId(displayed);
      const dark = useDarkTheme();
      const modelName = model?.name || selection?.model || t('choose');
      const disabled = Boolean(locked || !available);
      const tipShown = tipOn && open && pane === 'effort';
      const teamTipShown = teamTipOn && open && pane === 'effort';
      const resetTipShown = resetTipOn && open && pane === 'effort';

      const [fast, setFast] = useFastPreference(sessionId);
      const team = useTeamToggle({ teamMode, setTeamMode, available, t, onError: setError, mountedRef });
      /* 弹出面板定位 / 高度余量 / 外部关闭 / Escape。 */
      const { room, primeRoom } = usePopoverLayout({
        open, rootRef, popupRef, triggerRef,
        onOutside: handleOutside, onEscape: handleEscape
      });
      /* 提交串行化：结束后清掉预览值。 */
      const { busy, busyRef, commit } = useSelectionCommit({
        select, disabled, t, mountedRef,
        onError: setError,
        onSettled: clearPreview
      });
      /* 滑轨手势与键盘：移动只预览，释放才提交。 */
      const rail = useRailDrag({
        railRef, efforts, index, disabled,
        onMove: showEffort, onPick: chooseEffort,
        onCancel: cancelPreview, U
      });
      useAnchoredTip(tipShown, fastBtnRef, tipRef, 120, 44);
      useAnchoredTip(teamTipShown, teamInfoBtnRef, teamTipRef, 220, 60);
      useAnchoredTip(resetTipShown, resetRef, resetTipRef, 140, 48);

      const sparkles = useMemo(() => U.buildSparkles(22), [U]);
      const bloomMotes = useMemo(() => U.buildBloom(U.BLOOM_COUNT), [U]);

      /* `latest` 供 Escape 处理器读取「最近一次提交」的面板状态。只在 layout
       * effect 里同步：render 期间写 ref 会破坏渲染的纯粹性。刻意不放
       * open——Escape 监听器只在弹层打开期间绑定，这里只保留 Escape 退层
       * 真正需要的 pane/view 等即时状态，避免读到关闭动画窗口内的过期值。 */
      useLayoutEffect(() => {
        latest.current = { fast, peak, pane, efforts, index, savedEffort, view };
      });

      /* ---------- 副作用 ---------- */
      useEffect(() => { if (available) load(); }, [available, load]);

      useEffect(() => {
        mountedRef.current = true;
        return () => {
          mountedRef.current = false;
          timersRef.current.forEach(clearTimeout);
        };
      }, []);

      /* tooltip 绝不能比锚定它的状态活得更久 */
      useEffect(() => { if (!open) setTipOn(false); }, [open]);
      useEffect(() => { if (pane !== 'effort') setTipOn(false); }, [pane]);
      useEffect(() => { if (!open) setTeamTipOn(false); }, [open]);
      useEffect(() => { if (pane !== 'effort') setTeamTipOn(false); }, [pane]);
      useEffect(() => { if (!open) setResetTipOn(false); }, [open]);
      useEffect(() => { if (pane !== 'effort') setResetTipOn(false); }, [pane]);
      /* 重置出错/进入 busy 时按钮会变成 disabled，指针离开事件可能收不到；
       * 这里主动收起，避免提示卡悬在不响应的按钮上。 */
      useEffect(() => { if (busy || efforts.length === 0) setResetTipOn(false); }, [busy, efforts.length]);
      useEffect(() => {
        if (!open) { seenIndexRef.current = null; return; }
        if (seenIndexRef.current === null) { seenIndexRef.current = index; return; }
        const arrived = index === efforts.length - 1 && seenIndexRef.current !== index;
        seenIndexRef.current = index;
        if (arrived) setBloom(n => n + 1);
      }, [index, open, efforts.length]);

      /* 统一清掉峰值提示的定时器：既 cancel 掉还没触发的，也把数组清空，
       * 避免失效 id 无谓地累积（clearTimeout 对旧 id 是 no-op，但不整洁）。 */
      function clearTimers() {
        timersRef.current.forEach(clearTimeout);
        timersRef.current = [];
      }

      /* 进入峰值时的特效：先显示警告，随后落定 */
      function enterPeak() {
        clearTimers();
        setMessage(true);
        timersRef.current = [setTimeout(() => { if (mountedRef.current) setMessage(false); }, 1800)];
      }
      function showEffort(id) {
        const before = previewRef.current ?? savedEffort;
        previewRef.current = id;
        setPreview(id);
        if (U.isPeakId(id) && !U.isPeakId(before)) enterPeak();
        else if (!U.isPeakId(id)) {
          timersRef.current.forEach(clearTimeout);
          setMessage(false);
        }
      }

      /* 清掉预览值：提交结束/取消后回到“已保存档位”的显示。 */
      function clearPreview() {
        previewRef.current = null;
        setPreview(null);
      }
      /* 取消手势时连峰值提示一起回滚。 */
      function cancelPreview() {
        clearPreview();
        timersRef.current.forEach(clearTimeout);
        setMessage(false);
      }

      function chooseEffort(id) {
        if (!selection || disabled || !efforts.some(e => e.id === id)) return;
        showEffort(id);
        if (id !== savedEffort) void commit({ ...selection, reasoningEffort: id });
        else clearPreview();
      }
      function defaultStopId() {
        if (!efforts.length) return undefined;
        const declared = model?.reasoning?.defaultEffort;
        if (declared !== undefined && efforts.some(e => e.id === declared)) return declared;
        return efforts[Math.floor(efforts.length / 2)].id;
      }

      function resetToDefault() {
        if (disabled) return;
        setFast(false);
        const id = defaultStopId();
        if (id === undefined) return;      // 无处可重置（没有任何档位）
        chooseEffort(id);
      }

      function chooseModel(providerId, nextModel) {
        if (disabled || busyRef.current) return;
        const same = selection?.provider === providerId && selection?.model === nextModel.id;
        /* 切换时取中间档（参考规则）：floor(n/2)。没有声明档位的模型得到
         * 的载荷完全不含 `reasoningEffort` 键——缺失表示“无意见”，这与
         * 显式 null 不同。 */
        const levels = U.sortEfforts(nextModel.reasoning?.efforts);
        const mid = levels.length ? levels[Math.floor(levels.length / 2)].id : undefined;
        const id = same ? savedEffort : mid;
        setPane('effort');
        setView(1);
        setSubProvider(null);
        setQuery('');
        timersRef.current.forEach(clearTimeout);
        setMessage(false);
        setPreview(null);
        previewRef.current = null;
        void commit({
          provider: providerId, model: nextModel.id,
          ...(id === undefined ? {} : { reasoningEffort: id })
        });
      }

      function close() {
        rail.cancelDrag();
        setOpen(false);
        setQuery('');
        setPane('effort');
        setView(1);
        setSubProvider(null);
        setHighlight(0);
        triggerRef.current?.focus({ preventScroll: true });
      }

      /* ---------- 外部点击 + Escape（监听器由 usePopoverLayout 持有） ---------- */
      function handleOutside(event) {
        if (!rootRef.current?.contains(event.target)) close();
      }
      function handleEscape(event) {
        event.preventDefault();
        event.stopPropagation();
        /* Escape 每次退回一层，与参考实现一致：
         * 第 2 页 -> 第 1 页 -> 强度面板 -> 关闭。 */
        if (latest.current.pane === 'models') {
          if (latest.current.view === 2) { goBack(); }
          else { setPane('effort'); setQuery(''); }
        } else close();
      }

      /* 模型页打开时聚焦搜索框 */
      useLayoutEffect(() => {
        if (open && pane === 'models' && searchRef.current) searchRef.current.focus({ preventScroll: true });
      }, [open, pane]);

      /* 第 2 页当前展示的提供方（第 1 页为 null）。 */
      const activeProvider = subProvider === null
        ? null
        : groups.find(g => g.id === subProvider) ?? null;

      /* 第 2 页的行，按查询过滤。匹配规则与出厂选择器使用的
       * 大小写不敏感有序子序列规则相同。 */
      const providerModels = useMemo(() => {
        if (!activeProvider) return [];
        const q = query.trim().toLowerCase();
        if (!q) return activeProvider.models;
        return activeProvider.models.filter(m => {
          const name = (m.name || m.id).toLowerCase();
          if (name.includes(q)) return true;
          let i = 0;
          for (const ch of name) if (ch === q[i]) i++;
          return i === q.length;
        });
      }, [activeProvider, query]);

      /* 第 1 页只是提供方列表；那里没有需要过滤的内容。 */
      const flatModels = useMemo(
        () => (activeProvider
          ? providerModels.map(m => ({ group: activeProvider, model: m }))
          : []),
        [activeProvider, providerModels]
      );

      function enterProvider(gid) {
        setSubProvider(gid);
        setQuery('');
        setHighlight(0);
        setView(2);
      }
      function goBack() {
        setView(1);
        setSubProvider(null);
        setQuery('');
        setHighlight(0);
      }

      useEffect(() => { setHighlight(0); }, [query, pane, view]);

      function modelKeyDown(event) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          if (!flatModels.length) return;
          const delta = event.key === 'ArrowDown' ? 1 : -1;
          setHighlight(prev => (prev + delta + flatModels.length) % flatModels.length);
        } else if (event.key === 'Enter') {
          event.preventDefault();
          const entry = flatModels[highlight];
          if (entry) chooseModel(entry.group.id, entry.model);
        } else if (event.key === 'Home') {
          event.preventDefault(); setHighlight(0);
        } else if (event.key === 'End') {
          event.preventDefault(); setHighlight(flatModels.length - 1);
        }
      }

      /* ---------- 渲染 ---------- */
      const currentLabel = efforts.length
        ? (U.effortLabel(efforts[index], t) || t('effort'))
        : '';
      const triggerLabel = U.effortLabel(efforts.find(e => e.id === savedEffort), t);
      const status = error || (state.status === 'error' ? t('failed') : '');
      /* N 档标签：单档时走单数模板，避免英文出现 “1 levels”。 */
      const levelText = n => fill(t(n === 1 ? 'levelOne' : 'levels'), { count: n });
      const ROW_H = M.rowH, MODEL_H = M.modelH, LIST_MAX_H = M.listMaxH, LIST_PAD_B = M.listPadB;
      const HEAD_H = M.headH, SEARCH_H = M.searchH, EMPTY_H = M.emptyH, SEC_H = M.secH, PAD = M.padH;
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

      /* 错误提示行：原先用 bottom 锚定，会在「无推理档位」时压住
       * .cmes-noeffort 文案（那块和滑轨同样占据 top:65 起、line-height 26
       * 的带状区域，而 status 落在 bottom:6 正好与其重叠）。改为 top 锚定，
       * 落在顶部 ⚡/重置 按钮之间的空档（y 8..50 的 modelLink 那一行），
       * 那里无论有无档位、有无 team 行都恒为空，不会再与任何内容打架。 */
      const statusTop = 8;

      const classes = [
        `${P}-popover`,
        !open ? 'closed' : '',
        peak ? 'peak' : '',
        fast ? 'fast-mode' : '',
        message ? 'message' : ''
      ].filter(Boolean).join(' ');

      /* --- 模型页：第 1 页（提供方）+ 第 2 页（该提供方的模型） --- */
      const providerNodes = groups.map(g => {
        const isCurrent = selection?.provider === g.id;
        return h('button', {
          key: `p-${g.id}`,
          className: `${P}-row`,
          type: 'button',
          'aria-expanded': view === 2 && subProvider === g.id,
          onClick: () => enterProvider(g.id)
        },
          h('span', { className: `${P}-rowName` }, g.name),
          h('span', { className: `${P}-rowDot`, hidden: !isCurrent, 'aria-hidden': true }),
          icon('chevron', `${P}-rowChev`));
      });

      /* 失败会被展示出来，而不是被吞掉：接管座位之后，出厂选择器的按
       * 提供方失败列表也归我们报告。 */
      const noticeNodes = [];
      if (noticeRows > 0) {
        (state.failures || []).slice(0, 4).forEach((f, i) => {
          noticeNodes.push(h('div', {
            key: `f-${i}`, className: `${P}-failure`,
            title: f.message
          }, fill(t('loadFailed'), { name: f.name, message: f.message })));
        });
      } else if (groups.length === 0) {
        noticeNodes.push(h('div', { key: 'empty', className: `${P}-empty` },
          state.status === 'loading' ? t('loading') : t('empty')));
      }

      const modelNodes = providerModels.map(m => {
        const entry = flatModels.findIndex(x => x.model.id === m.id);
        const selected = selection?.provider === activeProvider?.id && selection?.model === m.id;
        const levelCount = U.sortEfforts(m.reasoning?.efforts).length;
        return h('button', {
          key: `m-${m.id}`,
          className: `${P}-model${selected ? ' sel' : ''}${levelCount ? '' : ' na'}${entry === highlight ? ' hovered' : ''}`,
          type: 'button',
          role: 'menuitemradio',
          'aria-checked': selected,
          disabled: busy,
          title: levelCount ? levelText(levelCount) : t('noLevels'),
          onMouseEnter: () => setHighlight(entry),
          onClick: () => chooseModel(activeProvider.id, m)
        },
          h('span', { className: `${P}-modelName` },
            h('span', null, m.name || m.id),
            h('span', { className: `${P}-cnt` }, levelCount ? levelText(levelCount) : t('noLevelsShort'))),
          icon('check', `${P}-ck`));
      });
      if (activeProvider && !modelNodes.length) {
        modelNodes.push(h('div', { key: 'empty', className: `${P}-empty` }, t('noMatch')));
      }

      const modelsView = h('div', {
        className: `${P}-pane ${P}-models${pane !== 'models' ? ' hidden' : ''}`,
        role: 'menu', 'aria-label': t('model'),
        inert: pane !== 'models' ? '' : undefined,
        onKeyDown: modelKeyDown
      },
        h('div', {
          className: `${P}-viewport${view === 2 ? ' view2' : ''}`
        },
          /* 第 1 页 —— 提供方（自有滚动容器，因此长列表可达） */
          h('div', { className: `${P}-page slot1` },
            h('div', { className: `${P}-sec` }, t('model')),
            h('div', { className: `${P}-rows` }, ...providerNodes, ...noticeNodes)),

          /* 第 2 页 —— 所选提供方的模型 */
          h('div', {
            className: `${P}-page slot2`,
            inert: view !== 2 ? '' : undefined
          },
            h('div', { className: `${P}-head` },
              h('button', {
                type: 'button', className: `${P}-back`,
                'aria-label': t('back'), title: t('back'),
                onClick: goBack
              }, icon('chevron', `${P}-iconSmall`)),
              h('span', { className: `${P}-title` },
                activeProvider ? activeProvider.name : '')),
            h('label', { className: `${P}-search` },
              icon('search', `${P}-iconSmall`),
              h('input', {
                ref: searchRef, type: 'text', value: query,
                placeholder: t('search'), 'aria-label': t('search'),
                spellCheck: false,
                onChange: e => setQuery(e.target.value)
              })),
            h('div', { className: `${P}-list` }, ...modelNodes))));

      /* --- 强度面板 --- */
      const effortView = h('div', {
        className: `${P}-pane ${P}-main${pane !== 'effort' ? ' hidden' : ''}`,
        inert: pane !== 'effort' ? '' : undefined,
        /* Agent Teams 行需要多一个行高；上面的弹出面板高度使用同一份
         * 度量（M），因此两者一起增长 */
        style: { [`--${P}-main-h`]: `${team.supported ? M.teamPaneH : M.effortPaneH}px` }
      },
        h('button', {
          className: `${P}-tool ${P}-fast${fast ? ' active' : ''}`,
          ref: fastBtnRef,
          'aria-label': t('fast'), 'aria-pressed': fast,
          'aria-describedby': `${P}-fast-tip`,
          /* tooltip 绝不能作为此按钮的子节点：弹出面板的 backdrop-filter
           * 会使它自身成为固定定位后代的包含块，从而裁掉该层。它在根节点
           * 渲染（见返回值），并通过 `tipOn` 显示。 */
          onPointerEnter: () => setTipOn(true),
          onPointerLeave: () => setTipOn(false),
          onFocus: () => setTipOn(true),
          onBlur: () => setTipOn(false),
          onClick: () => setFast(v => !v)
        },
          h('svg', { viewBox: '0 0 24 24', 'aria-hidden': true, style: { width: 15, height: 17, fill: fast ? 'currentColor' : 'none', stroke: 'currentColor', strokeWidth: fast ? 0.7 : 1.5, strokeLinejoin: 'round' } },
            h('path', { d: ICON.bolt }))),

        h('button', {
          className: `${P}-modelLink`, onClick: () => setPane('models'),
          'aria-label': t('model'), title: modelName
        },
          h('span', { className: `${P}-heading` }, currentLabel || t('choose'), icon('chevron', `${P}-iconSmall`)),
          h('span', { className: `${P}-modelLinkName` }, modelName)),

        h('div', { className: `${P}-warning` }, h('span', null, t('warning'))),

        h('button', {
          className: `${P}-tool ${P}-reset`,
          ref: resetRef,
          /* 只有在确实没有可重置内容时才禁用：旧的 `!model?.reasoning`
           * 判断让按钮对常见的“有强度项但未声明默认值”提供方保持可用却
           * 无效。 */
          disabled: busy || efforts.length === 0,
          'aria-label': t('reset'),
          'aria-describedby': `${P}-reset-tip`,
          /* 悬停提示改用与 ⚡ 相同的浮层卡片，而不是浏览器原生 title
           * （原生提示样式不可控，与面板的玻璃材质也不协调）。 */
          onPointerEnter: () => setResetTipOn(true),
          onPointerLeave: () => setResetTipOn(false),
          onFocus: () => setResetTipOn(true),
          onBlur: () => setResetTipOn(false),
          onClick: resetToDefault
        }, icon('reset')),

        efforts.length
          ? h('div', {
              className: `${P}-rail${rail.dragging ? ' dragging' : ''}`,
              ref: railRef,
              /* 逐档着色（问题 3）：填充、未填充轨道色调、标题墨色和圆点
               * 都由当前档位派生，因此每个档位都呈现自己的颜色，而不是只有
               * Ultra 特殊。 */
              style: {
                [`--${P}-fill`]: U.fillFor(displayed, dark),
                [`--${P}-track`]: U.trackFor(U.fillFor(displayed, dark), dark),
                [`--${P}-ink`]: U.inkFor(displayed, dark),
                [`--${P}-dot`]: 'var(--dsw-alias-label-caption,#b6b6b8)',
                /* 绽放粒子是当前档位颜色向白色提亮——对 Ultra 而言正好落在
                 * 测量得到的 #ceb0fa 左右紫色，无需第二张硬编码表 */
                [`--${P}-mote`]: U.mixHex(U.fillFor(displayed, dark), '#ffffff', dark ? 0.30 : 0.42),
                /* 一个无量纲比例同时驱动圆钮和填充。拖拽期间改读 liveRef 里的
                 * 连续比例，与 paintLive 的 DOM 直写保持同一个值——若这里仍用
                 * 吸附比例 fraction，越过档位阈值的那一帧 React 会把它写回
                 * 吸附位，圆钮偏离指针半个档距再弹回。 */
                [`--${P}-pos`]: rail.dragging ? (rail.liveRef.current ?? fraction) : fraction
              },
              role: 'slider', tabIndex: 0,
              'aria-label': t('effort'),
              'aria-valuemin': 0, 'aria-valuemax': efforts.length - 1,
              'aria-valuenow': index, 'aria-valuetext': currentLabel,
              'aria-disabled': busy || disabled,
              onPointerDown: rail.pointerDown, onPointerMove: rail.pointerMove,
              onPointerUp: rail.finish, onPointerCancel: rail.cancelDrag,
              onLostPointerCapture: () => { /* 丢失捕获不算取消 */ },
              onPointerLeave: () => rail.setHovered(-1),
              onKeyDown: rail.keyDown
            },
              h('div', { className: `${P}-fill` }),
              ...efforts.map((effort, i) => h('i', {
                key: effort.id,
                className: `${P}-dot${i <= index ? ' passed' : ''}${rail.hovered === i ? ' hovered' : ''}`,
                style: { [`--${P}-tick`]: efforts.length > 1 ? i / (efforts.length - 1) : 0 }
              })),
              h('div', { className: `${P}-sparks` },
                ...sparkles.map(s => h('i', {
                  key: s.key, className: `${P}-sp`,
                  style: { top: s.top, [`--b`]: s.b, [`--dur`]: s.dur, [`--delay`]: s.delay }
                }))),
              /* 到达绽放：以到达计数器为 key，因此挂载新 key 会让每颗
               * 粒子的动画从 0% 重新开始 */
              bloom
                ? h('div', {
                    key: `bloom-${bloom}`, className: `${P}-bloom`, 'aria-hidden': true
                  },
                    h('i', { className: `${P}-halo` }),
                    ...bloomMotes.map(m => h('i', {
                      key: m.key, className: `${P}-bp`,
                      style: {
                        [`--x0`]: m.x0, [`--y0`]: m.y0,
                        [`--x1`]: m.x1, [`--y1`]: m.y1,
                        [`--sz`]: m.sz, [`--bmax`]: m.bmax,
                        [`--bd`]: m.bd, [`--bdel`]: m.bdel
                      }
                    })))
                : null,
              h('div', { className: `${P}-knob` }))
          : h('div', { className: `${P}-noeffort` }, t('unsupported')),

        /* Agent Teams：DSH 放在模型菜单根面板里的开关，在滑杆下方重建。
         * 不具备该能力的宿主上完全隐藏，因此面板在那些宿主上保持原来的
         * 104px 形状。 */
        team.supported
          ? h('div', { className: `${P}-team` },
              h('span', { className: `${P}-teamLabel` },
                h('span', null, t('team')),
                h('button', {
                  type: 'button',
                  className: `${P}-teamInfo`,
                  ref: teamInfoBtnRef,
                  /* 可访问名只用简短的「Agent Teams」；整句说明交给
                   * aria-describedby 指向的提示卡，避免把长句塞进 label。 */
                  'aria-label': t('team'),
                  'aria-describedby': `${P}-team-tip`,
                  onPointerEnter: () => setTeamTipOn(true),
                  onPointerLeave: () => setTeamTipOn(false),
                  onFocus: () => setTeamTipOn(true),
                  onBlur: () => setTeamTipOn(false),
                  /* 提示卡的显隐完全交给 hover / focus：这里若再切一刀，
                   * 点击会把 hover 刚点亮的提示卡反过来关掉（指针还悬在上面，
                   * 不会重新触发 enter），表现为提示卡在光标下凭空消失。
                   * 点击只拦住冒泡，避免把整个弹层关掉。 */
                  onClick: event => { event.preventDefault(); event.stopPropagation(); }
                }, icon('info', `${P}-teamInfoIcon`))),
              h('button', {
                type: 'button', role: 'switch',
                className: `${P}-teamSwitch`,
                'aria-checked': team.enabled ? 'true' : 'false',
                'aria-label': t('team'),
                disabled: Boolean(locked || team.pending),
                onClick: () => team.toggle(!team.enabled)
              }))
          : null);

      /* 浮层（弹出面板 + tooltip）portal 到 document.body。
       * 原因：宿主 DSH 给输入区座位 `.composerSeat` 无条件写了
       * `will-change: transform`（ConversationRoot.module.css），按规范这使
       * seat 成为它每个 `position:fixed` 后代的包含块。本插件的弹层 / tooltip
       * 过去作为 `.cmes-root` 的子节点留在 seat 里，于是 fixed 坐标被按 seat
       * 盒子而非视口解读——弹层相对触发按钮整体平移（探针 rect 变成座位原点，
       * Firefox 上实测中心 Δ≈277、间隙≈276），又被 seat 的 `z-index:9` 层叠
       * 上下文压在 DSH 元素之下而无法操作。portal 到 body 后浮层脱离 seat 的
       * 包含块与层叠上下文：fixed 重新相对视口解析，z-index 也在根上下文生效，
       * 同时不干扰 DSH 想从 `will-change` 得到的合成层。DSH 自家浮层
       * （StatsPills / TurnUsagePanel / ApprovalWarning 等）采用同一做法。 */
      const overlay = h(React.Fragment, null,
        h('section', {
          className: classes, ref: popupRef, role: 'dialog',
          'aria-label': pane === 'models' ? t('model') : t('effort'),
          'aria-hidden': open ? undefined : 'true', inert: !open ? '' : undefined,
          onKeyDown: open ? event => trapFocus(popupRef.current, event) : undefined,
          style: {
            [`--${P}-height`]: `${pane === 'models' ? cappedHeight : (team.supported ? M.teamPaneH : M.effortPaneH)}px`,
            [`--${P}-ink`]: U.inkFor(displayed, dark)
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
          className: `${P}-trigger${U.isPeakId(savedEffort) ? ' peak' : ''}${fast ? ' fast' : ''}`,
          ref: triggerRef, disabled,
          'aria-label': `${modelName} ${triggerLabel}`.trim(),
          'aria-expanded': open, 'aria-haspopup': 'dialog', 'aria-busy': busy,
          style: { [`--${P}-ink`]: U.inkFor(savedEffort, dark) },
          onClick: () => {
            if (open) close();
            else {
              /* 打开前先量一次可用高度，首帧就是正确值，不会高度弹跳。 */
              primeRoom();
              setPane(model ? 'effort' : 'models');
              setOpen(true);
              load();
            }
          }
        },
          /* ⚡ 图标常驻渲染（不再 `fast ? … : null` 条件挂载），仅用 CSS 切换
           * 填充/透明。原因：⚡ 有 14px 宽，若仅在 Fast 开启时挂载，胶囊会随之
           * 变宽 ~15px，中心偏移，align() 让面板横移——与档位标签是同一类位移。
           * 常驻占位后胶囊宽度恒定，面板不再因开关 Fast 而移动。 */
          h('svg', { className: `${P}-bolt`, viewBox: '0 0 24 24', 'aria-hidden': true }, h('path', { d: ICON.bolt })),
          h('span', { className: `${P}-compact` }, icon('model')),
          h('span', { className: `${P}-caption` },
            modelName),
          triggerLabel
            ? h('span', { className: `${P}-triggerEffort` }, triggerLabel)
            : null,
          icon('down', `${P}-chev`)),

        /* 浮层 portal 到 body：脱离 composerSeat 的 will-change 包含块与
         * z-index:9 层叠上下文（完整说明见上方 overlay 定义处）。 */
        createPortal(overlay, document.body));
    }

    /* 懒加载样式表分块（client.styles.js）。React.lazy + Suspense 让座位
     * 在 CSS 到达前不绘制，因此绝不会出现无样式渲染——与终端插件加载自有
     * 分块采用同一模式。 */
    const SelectorBody = lazy(async () => {
      /* 两个分块按序加载：样式表负责 CSS 与布局度量，effort 分块负责强度
       * 阶梯/调色板/滑轨映射等纯函数（可脱离 React 单测）。
       * 分块加载失败时退回空组件，保持插件的 fail-open 约定：宁可不渲染，
       * 也不让输入框因一个懒加载错误而崩掉。 */
      try {
        const styles = await require.async('./client.styles.js');
        const effort = await require.async('./client.effort.js');
        const css = styles.css(P, styles.METRICS);
        return {
          default: props => h(Selector, {
            ...props, css, M: styles.METRICS, U: effort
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

    /* ================================================================== *
     * 插件
     * ================================================================== */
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
