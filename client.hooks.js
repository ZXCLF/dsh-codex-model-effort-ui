window.__ModuleLoader__.load({
  id: 'dsh-codex-model-effort-ui',
  chunk: 'client.hooks.js',
  factory(require) {
    const React = require('react');
    const { useState, useEffect, useLayoutEffect, useRef, useMemo } = React;
    var module = { exports: {} };
    var exports = module.exports;

    const P = 'cmes';   // CSS 前缀，与 `client.js` 内保持一致

    /* ------------------------------------------------------------ */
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
    function usePopoverLayout({ open, rootRef, popupRef, triggerRef, onOutside, onEscape }) {
      const [room, setRoom] = useState(0);
      const handlersRef = useRef({ onOutside, onEscape });
      useLayoutEffect(() => { handlersRef.current = { onOutside, onEscape }; });

      /* 把触发按钮对齐到弹层：直接写视口 top/left，并回写高度余量 */
      const align = React.useCallback(() => {
        const trigger = triggerRef.current?.getBoundingClientRect();
        const popup = popupRef.current;
        if (!trigger || !popup || !popup.isConnected) return;
        const width = Math.min(272, window.innerWidth - 24);
        const left = Math.max(12, Math.min((trigger.left + trigger.right - width) / 2, window.innerWidth - width - 12));
        /* 弹出面板 portal 到 body，position:fixed 恒相对视口，所以直接用 */
        popup.style.setProperty(`--${P}-left`, `${left}px`);
        popup.style.setProperty(`--${P}-top`, `${Math.max(12, trigger.top - popup.offsetHeight - 8)}px`);
        /* 触发按钮上方的空间：驱动高度钳制，同时写回 state，让 render */
        const roomAbove = Math.max(120, trigger.top - 20);
        popup.style.setProperty(`--${P}-room`, `${roomAbove}px`);
        setRoom(prev => (prev === roomAbove ? prev : roomAbove));
      }, [popupRef, triggerRef]);

      useLayoutEffect(() => {
        if (!open) return;
        let frame = 0;
        function outside(event) {
          /* 弹出面板 portal 到 body，已不在 `.cmes-root` 之内：外部点击判定 */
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
        /* 输入区是多行的：换行 / 贴图 / 切会话会让触发按钮在**既不产生 window */
        let observer = null;
        if (typeof ResizeObserver === 'function') {
          observer = new ResizeObserver(() => align());
          const anchor = triggerRef.current?.offsetParent;
          if (anchor) observer.observe(anchor);
          if (triggerRef.current) observer.observe(triggerRef.current);
          /* 弹层自身也要观察：面板高度带 `.2s` 过渡，切换 pane（强度 <-> 模型列表） */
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

      /* 打开前先量一次：首帧就有正确的高度 **和位置**，不会先回退到 CSS 里的 */
      function primeRoom() {
        align();
      }
      return { room, primeRoom };
    }
    function useFastPreference(sessionId) {
      const [fast, setFastState] = useState(() => readFast(sessionId));
      const fastRef = useRef(fast);
      const sessionRef = useRef(sessionId);
      useLayoutEffect(() => { fastRef.current = fast; }, [fast]);
      /* 宿主复用组件实例切换会话时，采纳新会话的偏好；真正的重新挂载已由 */
      useEffect(() => {
        if (sessionRef.current === sessionId) return;
        sessionRef.current = sessionId;
        const stored = readFast(sessionId);
        fastRef.current = stored;
        setFastState(stored);
      }, [sessionId]);
      /* 写穿：接受值或更新函数，与它所包裹的 setState 行为一致 */
      function setFast(next) {
        const value = typeof next === 'function' ? next(fastRef.current) : next;
        if (value === fastRef.current) return;
        fastRef.current = value;
        setFastState(value);
        writeFast(sessionId, value);
      }
      return [fast, setFast];
    }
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
    function useRailDrag({ railRef, efforts, index, disabled, onMove, onPick, onCancel, effortApi }) {
      const [dragging, setDragging] = useState(false);
      const [hovered, setHovered] = useState(-1);
      const dragRef = useRef(false);
      const pointerRef = useRef(null);
      const liveRef = useRef(null);
      const dragStartIndexRef = useRef(0);
      const lastAppliedRef = useRef(null);
      const apiRef = useRef({});

      /* 指针映射与吸附比例都在 effort 分块里，用真实滑轨矩形调用，便于单测 */
      const railBox = () => railRef.current?.getBoundingClientRect();
      function fractionAt(clientX) {
        return effortApi.fractionAt(clientX, railBox());
      }
      function nearestIndex(clientX) {
        return effortApi.nearestIndex(clientX, railBox(), efforts.length, index);
      }
      function paintLive(frac) {
        railRef.current?.style.setProperty(`--${P}-pos`, String(frac));
      }
      function stopFraction(i) {
        return effortApi.stopFraction(i, efforts.length);
      }
      /* 强制把圆钮放到档位上，绕过 React 对相同状态的跳过渲染 */
      function snapLive(i) {
        railRef.current?.style.setProperty(`--${P}-pos`, String(stopFraction(i)));
      }

      /* 只有一个地方把指针位置应用到滑轨：按压与文档级 move 都走这里 */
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
        /* 刻意不受 busy 门控：进行中的提交绝不能让滑轨不可抓握；提交会合并， */
        if (disabled || efforts.length < 2) return;
        /* 抑制原生拖放/文本选择，它们会触发 pointercancel 杀死手势 */
        event.preventDefault();
        railRef.current?.focus({ preventScroll: true });
        /* 指针捕获只是便利手段：手势由文档级监听器掌管 */
        try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* 非致命 */ }
        dragRef.current = true;
        pointerRef.current = event.pointerId;
        dragStartIndexRef.current = index;
        lastAppliedRef.current = null;
        setDragging(true);
        setHovered(-1);
        applyPointer(event.clientX);
      }

      /* 仅作悬停反馈；拖拽分支在文档级监听器里 */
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

      /* 取消的拖拽回滚到按压时记录的档位（不提交） */
      function cancelDrag() {
        if (!dragRef.current) return;
        dragRef.current = false;
        pointerRef.current = null;
        setDragging(false);
        liveRef.current = null;
        lastAppliedRef.current = null;
        /* 展示层回滚（预览、峰值提示）由调用方负责，Hook 只管手势与吸附 */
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
        /* 键盘移动本就落在档位上，仍显式吸附，避免同一次跳过渲染留下旧位置 */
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
        /* 窗口外释放不会到达文档；焦点丢失是唯一信号，手势不能一直锁死 */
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

      /* liveRef 在拖拽期间持有 paintLive 写入的**连续**比例（非档位吸附值） */
      return { dragging, hovered, setHovered, pointerDown, pointerMove, finish, cancelDrag, keyDown, liveRef };
    }
    function useEffortController(props) {
      const {
        selection, model, groups, available, disabled, setError,
        sessionId, teamMode, setTeamMode, t,
        open, setOpen, pane, setPane, setPreview, setMessage,
        query, setQuery, highlight, setHighlight, setTipOn,
        setTeamTipOn, setResetTipOn, setBloom, view, setView, subProvider, setSubProvider,
        efforts, savedEffort, index, peak,
        rootRef, popupRef, railRef, triggerRef, searchRef,
        previewRef, mountedRef, timersRef, latest,
        seenIndexRef, effortApi, select
      } = props;

      const [fast, setFast] = useFastPreference(sessionId);
      const team = useTeamToggle({ teamMode, setTeamMode, available, t, onError: setError, mountedRef });

      /* ---------- 意图层函数 ---------- */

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
        if (effortApi.isPeakId(id) && !effortApi.isPeakId(before)) enterPeak();
        else if (!effortApi.isPeakId(id)) {
          timersRef.current.forEach(clearTimeout);
          setMessage(false);
        }
      }

      /* 清掉预览值：提交结束/取消后回到"已保存档位"的显示 */
      function clearPreview() {
        previewRef.current = null;
        setPreview(null);
      }

      /* 取消手势时连峰值提示一起回滚 */
      function cancelPreview() {
        clearPreview();
        timersRef.current.forEach(clearTimeout);
        setMessage(false);
      }

      /* ---------- 提交 / 团队开关 / 弹层定位 ---------- */

      const { busy, busyRef, commit } = useSelectionCommit({
        select, disabled, t, mountedRef,
        onError: setError, onSettled: clearPreview
      });

      const { room, primeRoom } = usePopoverLayout({
        open, rootRef, popupRef, triggerRef,
        onOutside: handleOutside, onEscape: handleEscape
      });

      const rail = useRailDrag({
        railRef, efforts, index, disabled,
        onMove: showEffort, onPick: chooseEffort,
        onCancel: cancelPreview, effortApi
      });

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
        /* 切换时取中间档（参考规则）：floor(n/2) */
        const levels = effortApi.sortEfforts(nextModel.reasoning?.efforts);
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

      /* ---------- 外部点击 + Escape（监听器由 usePopoverLayout 持有） --------- */

      function handleOutside(event) {
        if (!rootRef.current?.contains(event.target)) close();
      }

      function handleEscape(event) {
        event.preventDefault();
        event.stopPropagation();
        /* Escape 每次退回一层，与参考实现一致： */
        if (latest.current.pane === 'models') {
          if (latest.current.view === 2) { goBack(); }
          else { setPane('effort'); setQuery(''); }
        } else close();
      }

      /* ---------- 模型页导航 ---------- */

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

      /* ---------- 派生（第 2 页数据） ---------- */

      /* 第 2 页当前展示的提供方（第 1 页为 null） */
      const activeProvider = subProvider === null
        ? null
        : groups.find(g => g.id === subProvider) ?? null;

      /* 第 2 页的行，按查询过滤 */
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

      /* 第 1 页只是提供方列表；那里没有需要过滤的内容 */
      const flatModels = useMemo(
        () => (activeProvider
          ? providerModels.map(m => ({ group: activeProvider, model: m }))
          : []),
        [activeProvider, providerModels]
      );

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

      /* ---------- 副作用 ---------- */

      /* `latest` 供 Escape 处理器读取"最近一次提交"的面板状态 */
      useLayoutEffect(() => {
        latest.current = { fast, peak, pane, efforts, index, savedEffort, view };
      });

      /* 模型页打开时聚焦搜索框 */
      useLayoutEffect(() => {
        if (open && pane === 'models' && searchRef.current) searchRef.current.focus({ preventScroll: true });
      }, [open, pane, searchRef]);

      useEffect(() => { setHighlight(0); }, [query, pane, view, setHighlight]);

      /* tooltip 绝不能比锚定它的状态活得更久 */
      useEffect(() => { if (!open) setTipOn(false); }, [open, setTipOn]);
      useEffect(() => { if (pane !== 'effort') setTipOn(false); }, [pane, setTipOn]);
      useEffect(() => { if (!open) setTeamTipOn(false); }, [open, setTeamTipOn]);
      useEffect(() => { if (pane !== 'effort') setTeamTipOn(false); }, [pane, setTeamTipOn]);
      useEffect(() => { if (!open) setResetTipOn(false); }, [open, setResetTipOn]);
      useEffect(() => { if (pane !== 'effort') setResetTipOn(false); }, [pane, setResetTipOn]);
      /* 重置出错/进入 busy 时按钮会变成 disabled，指针离开事件可能收不到； */
      useEffect(() => { if (busy || efforts.length === 0) setResetTipOn(false); }, [busy, efforts.length, setResetTipOn]);

      /* 抵达最右端时的绽放：只在 open 期间从别处落到末档时计数 +1 */
      useEffect(() => {
        if (!open) { seenIndexRef.current = null; return; }
        if (seenIndexRef.current === null) { seenIndexRef.current = index; return; }
        const arrived = index === efforts.length - 1 && seenIndexRef.current !== index;
        seenIndexRef.current = index;
        if (arrived) setBloom(n => n + 1);
      }, [index, open, efforts.length, seenIndexRef, setBloom]);

      /* 统一清掉峰值提示的定时器：既 cancel 掉还没触发的，也把数组清空 */
      useEffect(() => () => { timersRef.current.forEach(clearTimeout); }, [timersRef]);

      return {
        fast, setFast, team, busy, busyRef, rail, room, primeRoom,
        activeProvider, providerModels, flatModels,
        showEffort, clearPreview, cancelPreview,
        chooseEffort, resetToDefault, chooseModel,
        close, handleOutside, handleEscape,
        enterProvider, goBack, modelKeyDown
      };
    }

    exports.positionAbove = positionAbove;
    exports.useAnchoredTip = useAnchoredTip;
    exports.usePopoverLayout = usePopoverLayout;
    exports.useFastPreference = useFastPreference;
    exports.useSelectionCommit = useSelectionCommit;
    exports.useTeamToggle = useTeamToggle;
    exports.useRailDrag = useRailDrag;
    exports.useEffortController = useEffortController;

    return module.exports;
  }
});
