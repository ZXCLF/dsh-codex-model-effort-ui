window.__ModuleLoader__.load({
  id: 'dsh-codex-model-effort-ui',
  chunk: 'client.styles.js',
  factory(require) {
    var module = { exports: {} };

    const METRICS = {
      rowH: 41, modelH: 39, listMaxH: 252, headH: 36, searchH: 40,
      emptyH: 48, secH: 30, padH: 20, listPadB: 4,
      teamRowH: 34, effortPaneH: 104, teamPaneH: 138
    };

    /* ---------- 根元素与基础重置 ---------- */
    function cssRoot(P, metrics) {
      return `
      .${P}-root{
        position:relative;
        display:inline-flex;
        min-width:0;
        font-family:var(--dsw-font-family);
        font-size:14px;
        letter-spacing:0;
      }
      /* 浮层（弹层 + tooltip）已 portal 到 document.body，脱离 .cmes-root，因此 */
      .${P}-popover,.${P}-popover *,.${P}-tip,.${P}-tip *{
        box-sizing:border-box;
        corner-shape:round;
        font-family:var(--dsw-font-family);
      }
      .${P}-popover button{
        font:inherit;
        cursor:pointer;
        border:0;
        color:inherit;
      }
      .${P}-root *{
        box-sizing:border-box;
        corner-shape:round;
      }
      .${P}-root button{
        font:inherit;
        cursor:pointer;
        border:0;
        background:transparent;
        color:inherit;
      }
      
      `;
    }

    /* ---------- 触发按钮（收起态座位） ---------- */
    function cssTrigger(P, metrics) {
      return `
      /* ---------- 触发按钮（收起态座位） ---------- */
      .${P}-trigger{
        display:inline-flex;
        align-items:center;
        gap:5px;
        max-width:250px;
        height:28px;
        padding:0 7px;
        border-radius:8px;
        color:var(--dsw-alias-label-caption);
        font-size:13px!important;
      }
      .${P}-trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
      .${P}-trigger:disabled{
        cursor:default;
        opacity:.55;
      }
      .${P}-trigger:focus-visible{
        outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));
        outline-offset:2px;
      }
      /* ⚡ 图标常驻占位（client.js 里不再条件挂载）：Fast 关闭时透明但仍占 14px 槽位，
         开启时填充显色。胶囊宽度因此恒定，开关 Fast 不再让面板横移。 */
      .${P}-bolt{
        width:14px;
        height:16px;
        flex:none;
        color:var(--dsw-alias-label-primary);
        fill:none;
        stroke:transparent;
        stroke-width:1.5;
        stroke-linejoin:round;
      }
      .${P}-trigger.fast .${P}-bolt{
        fill:currentColor;
        stroke:currentColor;
        stroke-width:.7;
      }
      .${P}-iconSmall{
        width:14px;
        height:14px;
        flex:none;
      }
      /* 标题是唯一允许收缩的部分：模型名以省略号截断，而强度等级保留其 */
      .${P}-caption{
        flex:0 1 auto;
        display:var(--dsh-composer-model-text-display,inline);
        overflow:hidden;
        text-overflow:ellipsis;
        white-space:nowrap;
        min-width:0;
      }
      .${P}-triggerEffort{
        flex:none;
        min-width:34px;
        text-align:center;
        display:var(--dsh-composer-model-text-display,inline);
        white-space:nowrap;
        color:var(--${P}-ink,var(--dsw-alias-label-caption));
        transition:color .2s ease;
      }
      .${P}-compact{display:var(--dsh-composer-model-icon-display,none)}
      .${P}-chev{
        width:12px;
        height:12px;
        flex:none;
        color:var(--dsw-alias-label-caption);
        transition:transform .12s ease;
      }
      .${P}-trigger[aria-expanded=true] .${P}-chev{transform:rotate(180deg)}
      `;
    }

    /* ---------- Fast 提示框 ---------- */
    function cssTip(P, metrics) {
      return `
      /* Fast 提示框 */
      .${P}-tip{
        position:fixed;
        z-index:1400;
        padding:7px 12px;
        white-space:nowrap;
        font-family:var(--dsw-font-family);
        background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2));
        background:color-mix(in srgb,var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2)) 72%,transparent);
        backdrop-filter:blur(20px) saturate(180%);
        -webkit-backdrop-filter:blur(20px) saturate(180%);
        box-shadow:var(--dsw-elevation-panel);
        border-radius:10px;
        font-size:12px;
        line-height:17px;
        text-align:center;
        color:var(--dsw-alias-label-primary);
        opacity:0;
        visibility:hidden;
        pointer-events:none;
        transform:translateY(2px);
        transition:opacity .12s ease,transform .12s ease,visibility 0s .12s;
      }
      .${P}-tip.show{
        opacity:1;
        visibility:visible;
        transform:translateY(0);
        transition:opacity .12s ease,transform .12s ease,visibility 0s;
      }
      /* 参考实现中的 tooltip 是两行卡片：较重的标题压在柔和副标题上。
         “仅视觉效果”的披露只留给辅助技术，因此卡片保持参考实现的两行形态。 */
      .${P}-tip span{
        display:block;
        color:var(--dsw-alias-label-secondary);
      }
      .${P}-tip .${P}-tipTitle{
        color:var(--dsw-alias-label-primary);
        font-size:13px;
        font-weight:600;
        line-height:18px;
      }
      /* Agent Teams 描述是更长、会换行的卡片：外观与 Fast 提示相同，
         但可跨两行并左对齐以提升可读性。 */
      .${P}-teamTip{
        max-width:min(260px,calc(100vw - 32px));
        white-space:normal;
        text-align:left;
      }
      /* 重置提示卡：与 Fast 提示共用同一套玻璃外观（标题 + 说明两行），但说明句
         更长，允许换行并左对齐，避免被 nowrap 撑出卡片。 */
      .${P}-resetTip{
        max-width:min(240px,calc(100vw - 32px));
        white-space:normal;
        text-align:left;
      }
      
      `;
    }

    /* ---------- 弹出面板 ---------- */
    function cssPopover(P, metrics) {
      return `
      /* ---------- 弹出面板 ---------- */
      /* 弹出面板 portal 到 body，position:fixed 恒相对视口；定位由 align() 写入的 */
      .${P}-popover{
        position:fixed;
        top:var(--${P}-top,auto);
        left:var(--${P}-left,12px);
        width:272px;
        max-width:calc(100vw - 24px);
        height:var(--${P}-height,${metrics.effortPaneH}px);
        max-height:var(--${P}-room,calc(100vh - 52px));
        padding:0;
        font-family:var(--dsw-font-family);
        font-size:14px;
        letter-spacing:0;
        background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2));
        border-radius:14px;
        box-shadow:var(--dsw-elevation-panel);
        backdrop-filter:var(--dsw-menu-backdrop-filter);
        z-index:1100;
        overflow:hidden;
        transform-origin:top left;
        transition:opacity .18s ease,transform .18s ease,height .2s cubic-bezier(.2,.8,.2,1),visibility 0s;
      }
      .${P}-popover.closed{
        opacity:0;
        pointer-events:none;
        visibility:hidden;
        transform:translateY(-5px) scale(.98);
        transition-delay:0s,0s,0s,.18s;
      }
      .${P}-popover.peak{--dsw-elevation-stroke-color:rgba(145,78,246,.28)}
      
      `;
    }

    /* ---------- 面板分层 ---------- */
    function cssPane(P, metrics) {
      return `
      /* ---------- 面板分层 ---------- */
      .${P}-pane{
        position:absolute;
        left:0;
        right:0;
        bottom:0;
        opacity:1;
        transform:translateY(0);
        transition:opacity .14s ease,transform .2s ease,visibility 0s;
      }
      .${P}-pane.hidden{
        opacity:0;
        pointer-events:none;
        visibility:hidden;
        transform:translateY(5px);
        transition-delay:0s,0s,.14s;
      }
      
      `;
    }

    /* ---------- 强度面板 ---------- */
    function cssEffort(P, metrics) {
      return `
      /* ---------- 强度面板 ---------- */
      .${P}-main{height:var(--${P}-main-h,${metrics.effortPaneH}px)}
      .${P}-tool{
        position:absolute;
        top:7px;
        width:28px;
        height:28px;
        display:flex;
        align-items:center;
        justify-content:center;
        padding:0;
        border:0;
        border-radius:8px;
        background:transparent;
        color:var(--dsw-alias-label-caption);
      }
      .${P}-tool:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .${P}-fast{left:7px}
      .${P}-reset{right:7px}
      .${P}-tool svg{
        width:16px;
        height:16px;
      }
      .${P}-fast.active{color:var(--${P}-accent,#3988f6)}
      .${P}-popover.peak .${P}-fast.active{color:var(--${P}-accentPeak,#9b48eb)}
      .${P}-modelLink{
        position:absolute;
        left:43px;
        right:43px;
        top:8px;
        height:42px;
        display:flex;
        flex-direction:column;
        align-items:center;
        justify-content:center;
        padding:2px 4px;
        border:0;
        border-radius:5px;
        background:transparent;
        transition:opacity .2s ease;
      }
      .${P}-modelLink:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .${P}-heading{
        display:flex;
        gap:3px;
        justify-content:center;
        align-items:center;
        max-width:100%;
        height:20px;
        color:var(--${P}-ink,#3989e9);
        font-size:14px;
        line-height:20px;
        white-space:nowrap;
        transition:color .2s ease;
      }
      .${P}-heading svg{
        width:10px;
        height:10px;
        color:var(--dsw-alias-label-caption);
      }
      /* 强度面板中间那行的模型名：独立类名，避免与下方模型列表行的 */
      .${P}-modelLinkName{
        display:block;
        max-width:100%;
        height:18px;
        color:var(--dsw-alias-label-secondary);
        font-size:12px;
        line-height:18px;
        white-space:nowrap;
        overflow:hidden;
        text-overflow:ellipsis;
      }
      .${P}-warning{
        position:absolute;
        left:29px;
        right:29px;
        top:20px;
        text-align:center;
        line-height:18px;
        font-size:13px;
        opacity:0;
        pointer-events:none;
        transition:opacity .2s ease;
      }
      .${P}-warning span{
        display:inline-block;
        background:linear-gradient(90deg,var(--${P}-warnHi,#a965dd) 0%,var(--${P}-warnHi,#a965dd) 42%,var(--${P}-warnLo,#653780) 50%,var(--${P}-warnHi,#a965dd) 58%,var(--${P}-warnHi,#a965dd) 100%);
        background-size:300% 100%;
        background-position:0 0;
        background-clip:text;
        -webkit-background-clip:text;
        color:transparent;
        -webkit-text-fill-color:transparent;
      }
      .${P}-popover.message .${P}-modelLink,.${P}-popover.message .${P}-tool{
        opacity:0;
        pointer-events:none;
      }
      .${P}-popover.message .${P}-warning{opacity:1}
      .${P}-popover.message .${P}-warning span{animation:${P}-sweep 1.1s linear .2s 1 both}
      @keyframes ${P}-sweep{from{background-position:100% 0}to{background-position:0 0}}
      
      `;
    }

    /* ---------- 滑轨（可测量的滑杆） ---------- */
    function cssRail(P, metrics) {
      return `
      /* 滑轨（可测量的滑杆） */
      .${P}-rail{
        position:absolute;
        left:12px;
        right:12px;
        top:65px;
        height:26px;
        border-radius:16px;
        background:var(--${P}-track,#e8e7e8);
        touch-action:none;
        cursor:pointer;
        transition:background .25s ease;
      }
      /* 抓取区域 —— 可见圆钮高 30px 而轨道只有 26px，因此圆钮 2px 的外伸部分 */
      .${P}-rail::before{
        content:"";
        position:absolute;
        inset:-6px -3px;
        border-radius:20px;
      }
      .${P}-rail:focus-visible{
        outline:2px solid var(--dsw-focus-ring-color,#3989e9);
        outline-offset:2px;
      }
      .${P}-fill,.${P}-sparks{
        position:absolute;
        inset:0 auto 0 0;
        width:calc((100% - 30px)*var(--${P}-pos,0) + 15px);
        border-radius:13px 0 0 13px;
        overflow:hidden;
        pointer-events:none;
        transition:width .18s cubic-bezier(.2,.8,.2,1);
      }
      .${P}-fill{
        background:var(--${P}-fill,#3a83f7);
        transition:width .18s cubic-bezier(.2,.8,.2,1),background .25s ease;
      }
      .${P}-popover.peak .${P}-fill{
        background:var(--${P}-peakGradient,linear-gradient(90deg,#3b83f6 0%,#3b82f6 10%,#3d7bf3 20%,#4c75f4 30%,#6473fa 40%,#8d80fc 50%,#9375fd 55%,#9d78fd 60%,#a779fe 65%,#a476fe 70%,#9e73fe 75%,#9166fe 80%,#845af9 85%,#7d55f6 93%,#7448ee 100%));
        background-size:155% 100%;
        animation:${P}-colorflow 3.8s ease-in-out infinite alternate;
      }
      .${P}-popover.peak .${P}-fill::before{
        content:"";
        position:absolute;
        inset:-10px -40px;
        background:linear-gradient(100deg,transparent 18%,#ffffff08 35%,#ffffff30 48%,#ffffff06 66%,transparent 84%);
        animation:${P}-shimmer 4.5s ease-in-out infinite alternate;
      }
      @keyframes ${P}-colorflow{from{background-position:0 0}to{background-position:100% 0}}
      @keyframes ${P}-shimmer{from{transform:translateX(-45%)}to{transform:translateX(45%)}}
      .${P}-dot{
        position:absolute;
        top:11px;
        left:calc((100% - 30px)*var(--${P}-tick,0) + 15px);
        width:4px;
        height:4px;
        margin-left:-2px;
        border-radius:50%;
        background:var(--${P}-dot,#b6b6b8);
        pointer-events:none;
        transition:background .18s ease,opacity .18s ease,transform .14s ease;
      }
      /* 已通过的刻度落在填充色上，因此取圆钮自身的颜色：这是唯一能保证在两个
         主题下、每个档位的填充色上都可读的表面（浅色圆钮为白，深色圆钮为 #f9fafb）。 */
      .${P}-dot.passed{background:var(--${P}-dotPassed,rgba(255,255,255,.55))}
      .${P}-dot.hovered{transform:scale(1.75)}
      .${P}-popover.peak .${P}-dot{opacity:0}
      .${P}-sparks{
        opacity:0;
        transition:width .18s cubic-bezier(.2,.8,.2,1),opacity .25s ease;
      }
      .${P}-popover.peak .${P}-sparks,.${P}-popover.fast-mode .${P}-sparks{opacity:1}
      .${P}-sp{
        position:absolute;
        width:3px;
        height:3px;
        border-radius:50%;
        background:#fff;
        opacity:var(--b,1);
        transform:scale(var(--b,1));
        animation:${P}-drift var(--dur,3s) linear infinite;
        animation-delay:var(--delay,0s);
      }
      @keyframes ${P}-drift{0%{left:-4%;opacity:0}6%{opacity:var(--b,1)}94%{opacity:var(--b,1)}100%{left:104%;opacity:0}}
      
      `;
    }

    /* ---------- 到达绽放 ---------- */
    function cssBloom(P, metrics) {
      return `
      /* 到达绽放 */
      .${P}-bloom{
        position:absolute;
        left:calc(100% - 15px);
        top:13px;
        width:0;
        height:0;
        pointer-events:none;
        z-index:3;
      }
      .${P}-bp{
        position:absolute;
        left:0;
        top:0;
        width:var(--sz,4px);
        height:var(--sz,4px);
        margin-top:calc(var(--sz,4px) * -0.5);
        margin-left:calc(var(--sz,4px) * -0.5);
        border-radius:50%;
        background:var(--${P}-mote,#c9a9fb);
        box-shadow:0 0 6px var(--${P}-mote,#c9a9fb);
        opacity:0;
        animation:${P}-burst var(--bd,.62s) cubic-bezier(.15,.72,.25,1) var(--bdel,0s) 1 both;
      }
      @keyframes ${P}-burst{
        0%{
          opacity:0;
          transform:translate(var(--x0,0px),var(--y0,0px)) scale(.4);
        }
        18%{opacity:var(--bmax,.95)}
        100%{
          opacity:0;
          transform:translate(var(--x1,0px),var(--y1,0px)) scale(.5);
        }
      }
      /* 一个柔和的圆环随粒子一起扩散：它让爆发读作“绽放”，而不是散落的点 */
      .${P}-halo{
        position:absolute;
        left:0;
        top:0;
        width:52px;
        height:52px;
        margin:-26px 0 0 -26px;
        border-radius:50%;
        background:radial-gradient(circle,var(--${P}-mote,#c9a9fb) 0%,transparent 66%);
        opacity:0;
        animation:${P}-haloRing .5s ease-out 1 both;
      }
      @keyframes ${P}-haloRing{0%{opacity:.55;transform:scale(.24)}100%{opacity:0;transform:scale(1.55)}}
      .${P}-knob{
        position:absolute;
        left:calc((100% - 30px)*var(--${P}-pos,0));
        top:-2px;
        width:30px;
        height:30px;
        border-radius:50%;
        background:var(--${P}-knob,var(--dsw-alias-bg-layer-2,#f8f8f8));
        box-shadow:var(--dsw-elevation-panel),0 1px 3px var(--${P}-knobShadow,rgba(0,0,0,.10));
        border:.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.07));
        pointer-events:none;
        z-index:2;
        transform:scale(1);
        transform-origin:50% 50%;
        transition:left .18s cubic-bezier(.2,.8,.2,1),transform .34s cubic-bezier(.34,1.56,.64,1);
      }
      /* 按压 / 释放形变。 */
      .${P}-rail.dragging .${P}-knob{transform:scale(1.16)}
      /* 拖拽期间圆钮必须以无 left 过渡、无吸附的方式跟随指针——吸附发生在释放时。
         transform 过渡保留，因此按压本身的形变仍然平滑。 */
      .${P}-rail.dragging .${P}-knob{transition:transform .14s cubic-bezier(.2,.9,.3,1.2)}
      .${P}-rail.dragging .${P}-fill{transition:none}
      .${P}-rail.dragging{cursor:grabbing}
      .${P}-noeffort{
        position:absolute;
        top:65px;
        left:12px;
        right:12px;
        text-align:center;
        font-size:12px;
        line-height:26px;
        color:var(--dsw-alias-label-secondary);
      }
      `;
    }

    /* ---------- Agent Teams 行（DSH >= 0.2.2） ---------- */
    function cssTeam(P, metrics) {
      return `
      /* Agent Teams 行（DSH >= 0.2.2） */
      .${P}-team{
        position:absolute;
        left:8px;
        right:8px;
        top:96px;
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:16px;
        min-height:${metrics.teamRowH}px;
        padding:0 8px;
        border-radius:var(--dsw-radius-md);
        color:var(--dsw-alias-label-primary);
        font-size:13px;
        line-height:20px;
      }
      .${P}-teamLabel{
        display:inline-flex;
        align-items:center;
        gap:4px;
        min-width:0;
      }
      .${P}-teamInfo{
        display:inline-flex;
        align-items:center;
        justify-content:center;
        width:20px;
        height:20px;
        flex:none;
        padding:0;
        border:0;
        border-radius:0;
        background:transparent;
        color:var(--dsw-alias-label-caption);
        cursor:help;
      }
      .${P}-teamInfo svg{
        width:11px;
        height:11px;
      }
      /* 开关随弹出面板 portal 到 body，不再位于 .cmes-root 之内，因此规则不能用 */
      .${P}-teamSwitch{
        position:relative;
        flex:none;
        width:32px;
        height:18px;
        padding:0;
        border:0;
        border-radius:999px;
        background:var(--dsw-alias-interactive-bg-hover-solid,#cfd1d6);
        color:inherit;
        font:inherit;
        cursor:pointer;
        box-sizing:border-box;
        transition:background .16s ease;
      }
      .${P}-teamSwitch[aria-checked=true]{background:var(--dsw-alias-state-business-primary,#4d6bfe)}
      .${P}-teamSwitch:disabled{
        opacity:.45;
        cursor:default;
      }
      .${P}-teamSwitch:focus-visible{
        outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));
        outline-offset:2px;
      }
      .${P}-teamSwitch::after{
        content:"";
        position:absolute;
        top:2px;
        left:2px;
        width:14px;
        height:14px;
        border-radius:50%;
        background:#fff;
        box-shadow:0 1px 2px rgba(0,0,0,.22);
        transition:transform .16s ease;
      }
      .${P}-teamSwitch[aria-checked=true]::after{transform:translateX(14px)}
      @media (hover:hover){.${P}-team:hover{background:var(--dsw-alias-interactive-bg-hover)}}
      @media (prefers-reduced-motion:reduce){
        .${P}-sp{animation-duration:calc(var(--dur,3s) * 2.6)}
        /* 到达爆发纯属装饰；直接让它坍缩而不是放慢，
           因为缓慢的径向爆发会读作渲染故障 */
        .${P}-bp{
          animation-duration:.01s;
          animation-delay:0s;
        }
        .${P}-halo{animation-duration:.01s}
        /* 按压保留较小、无过渡的隆起：有动作而无位移 */
        .${P}-rail.dragging .${P}-knob{
          transform:scale(1.06);
          transition:none;
        }
      }
      
      `;
    }

    /* ---------- 模型页：两级下钻 ---------- */
    function cssModelPage(P, metrics) {
      return `
      /* 模型页：两级下钻 */
      /* 问题 2 修复：面板以 bottom:0 锚定但没有 top，因此高度由内容决定。这使 */
      .${P}-models{
        top:0;
        height:100%;
        padding:10px;
        overflow:hidden;
        display:flex;
        flex-direction:column;
      }
      .${P}-viewport{
        position:relative;
        overflow:hidden;
        transition:height .3s cubic-bezier(.32,.72,.28,1);
        flex:1 1 auto;
        min-height:0;
      }
      /* 每页都是满高 flex 列，使其内部列表可以滚动。 */
      .${P}-page{
        position:absolute;
        top:0;
        left:0;
        width:100%;
        height:100%;
        display:flex;
        flex-direction:column;
        overflow:hidden;
        transition:transform .3s cubic-bezier(.32,.72,.28,1);
      }
      .${P}-page.slot1{transform:translateX(0)}
      .${P}-page.slot2{transform:translateX(100%)}
      .${P}-viewport.view2 .${P}-page.slot1{transform:translateX(-100%)}
      .${P}-viewport.view2 .${P}-page.slot2{transform:translateX(0)}
      .${P}-sec{
        flex:none;
        font-size:12px;
        line-height:1.5;
        color:var(--dsw-alias-label-tertiary,#9aa0ab);
        padding:4px 8px 8px;
      }
      /* 第 1 页的提供方列表需要自己的滚动容器：参考实现领教过，被裁掉的提供方行
         不可达，因为第 1 页没有滚动容器。 */
      .${P}-rows{
        flex:1 1 auto;
        min-height:0;
        overflow-y:auto;
        overscroll-behavior:contain;
        padding:0 2px 4px;
      }
      .${P}-row{
        width:100%;
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:8px;
        background:transparent;
        border:0;
        color:var(--dsw-alias-label-primary);
        font:inherit;
        font-size:14px;
        line-height:1.5;
        padding:10px;
        border-radius:10px;
        cursor:pointer;
        text-align:left;
        user-select:none;
      }
      .${P}-row:hover,.${P}-row:focus-visible{
        background:var(--dsw-alias-interactive-bg-hover);
        outline:none;
      }
      /* 问题 1：一个小蓝点标记拥有当前模型的提供方，因此无需逐个打开提供方就能
         看到活动分组。它是第二个元素（名称之后），因此位于行的右端。 */
      .${P}-rowDot{
        flex:none;
        width:6px;
        height:6px;
        border-radius:50%;
        background:var(--${P}-accent,#3a83f7);
        box-shadow:0 0 0 3px var(--${P}-accentHalo,rgba(58,131,247,.16));
      }
      /* 提供方行是名称 + 圆点 + 箭头：名称吸收空闲空间，把圆点和箭头推到右边缘 */
      .${P}-rowName{
        flex:1 1 auto;
        min-width:0;
        overflow:hidden;
        text-overflow:ellipsis;
        white-space:nowrap;
      }
      .${P}-rowChev{
        width:11px;
        height:11px;
        flex:none;
        color:var(--dsw-alias-label-tertiary,#9aa0ab);
      }
      .${P}-head{
        flex:none;
        display:flex;
        align-items:center;
        gap:6px;
        padding:2px 4px 8px;
      }
      .${P}-back{
        width:26px;
        height:26px;
        flex:none;
        display:grid;
        place-items:center;
        background:transparent;
        border:0;
        border-radius:8px;
        color:var(--dsw-alias-label-tertiary,#9aa0ab);
        cursor:pointer;
      }
      .${P}-back:hover{
        background:var(--dsw-alias-interactive-bg-hover);
        color:var(--dsw-alias-label-primary);
      }
      .${P}-back svg{
        width:12px;
        height:12px;
      }
      .${P}-title{
        font-size:14px;
        font-weight:600;
        overflow:hidden;
        text-overflow:ellipsis;
        white-space:nowrap;
      }
      .${P}-search{
        flex:none;
        display:flex;
        align-items:center;
        gap:8px;
        margin:0 4px 6px;
        padding:7px 10px;
        background:var(--dsw-alias-bg-layer-3,var(--dsw-alias-interactive-bg-hover));
        border-radius:10px;
      }
      .${P}-search svg{
        width:13px;
        height:13px;
        flex:none;
        color:var(--dsw-alias-label-caption,#7c8290);
      }
      .${P}-search input{
        flex:1 1 auto;
        min-width:0;
        background:transparent;
        border:0;
        outline:0;
        color:var(--dsw-alias-label-primary);
        font:inherit;
        font-size:13px;
      }
      .${P}-list{
        flex:1 1 auto;
        min-height:0;
        overflow-y:auto;
        max-height:${metrics.listMaxH}px;
        overscroll-behavior:contain;
        padding:0 2px 4px;
      }
      .${P}-model{
        width:100%;
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:8px;
        background:transparent;
        border:0;
        color:var(--dsw-alias-label-primary);
        font:inherit;
        font-size:14px;
        line-height:1.5;
        padding:9px 10px;
        border-radius:9px;
        cursor:pointer;
        text-align:left;
        user-select:none;
      }
      .${P}-model:hover,.${P}-model:focus-visible{
        background:var(--dsw-alias-interactive-bg-hover);
        outline:none;
      }
      /* 键盘高亮：方向键在列表里移动时没有 :hover，必须由 .hovered 类给出与
         悬停一致的底色，否则用户看不到当前高亮的是哪一行（Enter 却会选中它）。 */
      .${P}-model.hovered{background:var(--dsw-alias-interactive-bg-hover)}
      .${P}-modelName{
        display:flex;
        align-items:center;
        gap:6px;
        min-width:0;
      }
      .${P}-modelName>span:first-child{
        overflow:hidden;
        text-overflow:ellipsis;
        white-space:nowrap;
      }
      .${P}-model.na .${P}-modelName>span:first-child{color:var(--dsw-alias-label-tertiary,#9aa0ab)}
      .${P}-cnt{
        flex:none;
        font-size:10.5px;
        color:var(--dsw-alias-label-caption,#7c8290);
        background:var(--dsw-alias-interactive-bg-hover);
        border-radius:6px;
        padding:1px 6px;
      }
      .${P}-model.na .${P}-cnt{color:var(--dsw-alias-state-warn-label,#6b5b4a)}
      .${P}-ck{
        width:15px;
        height:15px;
        flex:none;
        color:var(--dsw-alias-label-primary);
        opacity:0;
      }
      .${P}-model.sel .${P}-ck{opacity:1}
      .${P}-empty{
        color:var(--dsw-alias-label-tertiary,#9aa0ab);
        font-size:13px;
        padding:14px 10px;
        text-align:center;
      }
      .${P}-failure{
        border-radius:8px;
        background:var(--dsw-alias-interactive-bg-hover-danger,rgba(229,72,77,.12));
        color:var(--dsw-alias-state-error-primary,#e5484d);
        font-size:12px;
        line-height:1.6;
        padding:4px 8px;
        margin:0 2px 3px;
        word-break:break-word;
      }
      /* 错误提示行只做展示：它覆盖在 modelLink（强度面板）/ 返回+搜索（模型页） */
      .${P}-status{
        position:absolute;
        pointer-events:none;
      }
      .${P}-sr{
        position:absolute;
        width:1px;
        height:1px;
        padding:0;
        overflow:hidden;
        clip-path:inset(50%);
        white-space:nowrap;
      }
      
      `;
    }

    /* ---------- 深色主题 ---------- */
    function cssDark(P, metrics) {
      return `
      /* 深色主题 */
      body[data-ds-dark-theme] .${P}-root{
        /* 圆钮变成亮色圆片：它在深色下继承的 token（#2c2c2e）与 #232324 轨道
           几乎相同，会消失 */
        --${P}-knob:#f9fafb;
        --${P}-knobShadow:rgba(0,0,0,.45);
        /* 已通过的刻度与圆钮同色，因此在每种深色填充上都可读 */
        --${P}-dotPassed:#f9fafb;
        /* 强调色提升为出厂深色 business/peak 色相 */
        --${P}-accent:#7aaaff;
        --${P}-accentPeak:#c39bff;
        --${P}-accentHalo:rgba(122,170,255,.20);
        /* 配额闪光在深色卡片上扫过一道亮带：浅色主题的暗带会低于卡片对比度
           而消失 */
        --${P}-warnHi:#c39bff;
        --${P}-warnLo:#f3e6ff;
        /* Ultra 渐变保留其色相弧线，但每个色标都能与轨道区分 */
        --${P}-peakGradient:linear-gradient(90deg,#3e89ff 0%,#438bff 10%,#518dff 20%,#668bff 30%,#7c8aff 40%,#9386ff 50%,#a084ff 55%,#a785ff 60%,#b085ff 65%,#b087ff 70%,#af8bff 75%,#ae8fff 80%,#ae91ff 85%,#af95ff 93%,#b296fe 100%);
        /* Ultra 的浮起描边在深色对比下可读 */
        --dsw-elevation-stroke-color:rgba(176,133,255,.45);
      }
      
      `;
    }

    /* 聚合所有 section 函数，返回完整样式表 */
    function css(P, metrics = METRICS) {
      return [
        cssRoot(P, metrics),
        cssTrigger(P, metrics),
        cssTip(P, metrics),
        cssPopover(P, metrics),
        cssPane(P, metrics),
        cssEffort(P, metrics),
        cssRail(P, metrics),
        cssBloom(P, metrics),
        cssTeam(P, metrics),
        cssModelPage(P, metrics),
        cssDark(P, metrics),
      ].join(String.fromCharCode(10));
    }

    module.exports.METRICS = METRICS;
    module.exports.css = css;
    return module.exports;
  }
});
