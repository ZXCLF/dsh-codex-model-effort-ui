window.__ModuleLoader__.load({
  id: 'dsh-codex-model-effort-ui',
  chunk: 'client.views.js',
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
    function renderModelsView(ctx) {
      const P = ctx.P, h = ctx.h, icon = ctx.icon, t = ctx.t, fill = ctx.fill;
      const effortApi = ctx.effortApi;

      /* 第 1 页 —— 提供方（每行 provider 名 + 当前组蓝点 + 雪弗龙） */
      const providerNodes = ctx.groups.map(g => {
        const isCurrent = ctx.selection?.provider === g.id;
        return h('button', {
          key: `p-${g.id}`,
          className: `${P}-row`,
          type: 'button',
          'aria-expanded': ctx.view === 2 && ctx.subProvider === g.id,
          onClick: () => ctx.enterProvider(g.id)
        },
          h('span', { className: `${P}-rowName` }, g.name),
          h('span', { className: `${P}-rowDot`, hidden: !isCurrent, 'aria-hidden': true }),
          icon('chevron', `${P}-rowChev`));
      });

      /* 失败会被展示出来，而不是被吞掉：接管座位之后，出厂选择器的按 */
      const noticeNodes = [];
      if (ctx.noticeRows > 0) {
        (ctx.state.failures || []).slice(0, 4).forEach((f, i) => {
          noticeNodes.push(h('div', {
            key: `f-${i}`, className: `${P}-failure`,
            title: f.message
          }, fill(t('loadFailed'), { name: f.name, message: f.message })));
        });
      } else if (ctx.groups.length === 0) {
        noticeNodes.push(h('div', { key: 'empty', className: `${P}-empty` },
          ctx.state.status === 'loading' ? t('loading') : t('empty')));
      }

      /* 第 2 页 —— 所选提供方的模型（带" N 档 "徽标） */
      const modelNodes = ctx.providerModels.map(m => {
        const entry = ctx.flatModels.findIndex(x => x.model.id === m.id);
        const selected = ctx.selection?.provider === ctx.activeProvider?.id && ctx.selection?.model === m.id;
        const levelCount = effortApi.sortEfforts(m.reasoning?.efforts).length;
        const levelText = n => fill(t(n === 1 ? 'levelOne' : 'levels'), { count: n });
        return h('button', {
          key: `m-${m.id}`,
          className: `${P}-model${selected ? ' sel' : ''}${levelCount ? '' : ' na'}${entry === ctx.highlight ? ' hovered' : ''}`,
          type: 'button',
          role: 'menuitemradio',
          'aria-checked': selected,
          disabled: ctx.busy,
          title: levelCount ? levelText(levelCount) : t('noLevels'),
          onMouseEnter: () => ctx.setHighlight(entry),
          onClick: () => ctx.chooseModel(ctx.activeProvider.id, m)
        },
          h('span', { className: `${P}-modelName` },
            h('span', null, m.name || m.id),
            h('span', { className: `${P}-cnt` }, levelCount ? levelText(levelCount) : t('noLevelsShort'))),
          icon('check', `${P}-ck`));
      });
      if (ctx.activeProvider && !modelNodes.length) {
        modelNodes.push(h('div', { key: 'empty', className: `${P}-empty` }, t('noMatch')));
      }

      return h('div', {
        className: `${P}-pane ${P}-models${ctx.pane !== 'models' ? ' hidden' : ''}`,
        role: 'menu', 'aria-label': t('model'),
        inert: ctx.pane !== 'models' ? '' : undefined,
        onKeyDown: ctx.modelKeyDown
      },
        h('div', {
          className: `${P}-viewport${ctx.view === 2 ? ' view2' : ''}`
        },
          /* 第 1 页 —— 提供方（自有滚动容器，因此长列表可达） */
          h('div', { className: `${P}-page slot1` },
            h('div', { className: `${P}-sec` }, t('model')),
            h('div', { className: `${P}-rows` }, ...providerNodes, ...noticeNodes)),

          /* 第 2 页 —— 所选提供方的模型 */
          h('div', {
            className: `${P}-page slot2`,
            inert: ctx.view !== 2 ? '' : undefined
          },
            h('div', { className: `${P}-head` },
              h('button', {
                type: 'button', className: `${P}-back`,
                'aria-label': t('back'), title: t('back'),
                onClick: ctx.goBack
              }, icon('chevron', `${P}-iconSmall`)),
              h('span', { className: `${P}-title` },
                ctx.activeProvider ? ctx.activeProvider.name : '')),
            h('label', { className: `${P}-search` },
              icon('search', `${P}-iconSmall`),
              h('input', {
                ref: ctx.searchRef, type: 'text', value: ctx.query,
                placeholder: t('search'), 'aria-label': t('search'),
                spellCheck: false,
                onChange: e => ctx.setQuery(e.target.value)
              })),
            h('div', { className: `${P}-list` }, ...modelNodes))));
    }
    function renderEffortView(ctx) {
      const P = ctx.P, h = ctx.h, icon = ctx.icon, t = ctx.t;
      const effortApi = ctx.effortApi, metrics = ctx.metrics;
      const ICON = ctx.ICON;

      return h('div', {
        className: `${P}-pane ${P}-main${ctx.pane !== 'effort' ? ' hidden' : ''}`,
        inert: ctx.pane !== 'effort' ? '' : undefined,
        /* Agent Teams 行需要多一个行高；上面的弹出面板高度使用同一份 */
        style: { [`--${P}-main-h`]: `${ctx.team.supported ? metrics.teamPaneH : metrics.effortPaneH}px` }
      },
        h('button', {
          className: `${P}-tool ${P}-fast${ctx.fast ? ' active' : ''}`,
          ref: ctx.fastBtnRef,
          'aria-label': t('fast'), 'aria-pressed': ctx.fast,
          'aria-describedby': `${P}-fast-tip`,
          /* tooltip 绝不能作为此按钮的子节点：弹出面板的 backdrop-filter */
          onPointerEnter: () => ctx.setTipOn(true),
          onPointerLeave: () => ctx.setTipOn(false),
          onFocus: () => ctx.setTipOn(true),
          onBlur: () => ctx.setTipOn(false),
          onClick: () => ctx.setFast(v => !v)
        },
          h('svg', { viewBox: '0 0 24 24', 'aria-hidden': true, style: { width: 15, height: 17, fill: ctx.fast ? 'currentColor' : 'none', stroke: 'currentColor', strokeWidth: ctx.fast ? 0.7 : 1.5, strokeLinejoin: 'round' } },
            h('path', { d: ICON.bolt }))),

        h('button', {
          className: `${P}-modelLink`, onClick: () => ctx.setPane('models'),
          'aria-label': t('model'), title: ctx.modelName
        },
          h('span', { className: `${P}-heading` }, ctx.currentLabel || t('choose'), icon('chevron', `${P}-iconSmall`)),
          h('span', { className: `${P}-modelLinkName` }, ctx.modelName)),

        h('div', { className: `${P}-warning` }, h('span', null, t('warning'))),

        h('button', {
          className: `${P}-tool ${P}-reset`,
          ref: ctx.resetRef,
          /* 只有在确实没有可重置内容时才禁用：旧的 `!model?.reasoning` */
          disabled: ctx.busy || ctx.efforts.length === 0,
          'aria-label': t('reset'),
          'aria-describedby': `${P}-reset-tip`,
          /* 悬停提示改用与 ⚡ 相同的浮层卡片，而不是浏览器原生 title */
          onPointerEnter: () => ctx.setResetTipOn(true),
          onPointerLeave: () => ctx.setResetTipOn(false),
          onFocus: () => ctx.setResetTipOn(true),
          onBlur: () => ctx.setResetTipOn(false),
          onClick: ctx.resetToDefault
        }, icon('reset')),

        ctx.efforts.length
          ? h('div', {
              className: `${P}-rail${ctx.rail.dragging ? ' dragging' : ''}`,
              ref: ctx.railRef,
              /* 逐档着色：填充、未填充轨道色调、标题墨色和圆点 */
              style: {
                [`--${P}-fill`]: effortApi.fillFor(ctx.displayed, ctx.dark),
                [`--${P}-track`]: effortApi.trackFor(effortApi.fillFor(ctx.displayed, ctx.dark), ctx.dark),
                [`--${P}-ink`]: effortApi.inkFor(ctx.displayed, ctx.dark),
                [`--${P}-dot`]: 'var(--dsw-alias-label-caption,#b6b6b8)',
                /* 绽放粒子是当前档位颜色向白色提亮——对 Ultra 而言正好落在 */
                [`--${P}-mote`]: effortApi.mixHex(effortApi.fillFor(ctx.displayed, ctx.dark), '#ffffff', ctx.dark ? 0.30 : 0.42),
                /* 一个无量纲比例同时驱动圆钮和填充 */
                [`--${P}-pos`]: ctx.rail.dragging ? (ctx.rail.liveRef.current ?? ctx.fraction) : ctx.fraction
              },
              role: 'slider', tabIndex: 0,
              'aria-label': t('effort'),
              'aria-valuemin': 0, 'aria-valuemax': ctx.efforts.length - 1,
              'aria-valuenow': ctx.index, 'aria-valuetext': ctx.currentLabel,
              'aria-disabled': ctx.busy || ctx.disabled,
              onPointerDown: ctx.rail.pointerDown, onPointerMove: ctx.rail.pointerMove,
              onPointerUp: ctx.rail.finish, onPointerCancel: ctx.rail.cancelDrag,
              onLostPointerCapture: () => { /* 丢失捕获不算取消 */ },
              onPointerLeave: () => ctx.rail.setHovered(-1),
              onKeyDown: ctx.rail.keyDown
            },
              h('div', { className: `${P}-fill` }),
              ...ctx.efforts.map((effort, i) => h('i', {
                key: effort.id,
                className: `${P}-dot${i <= ctx.index ? ' passed' : ''}${ctx.rail.hovered === i ? ' hovered' : ''}`,
                style: { [`--${P}-tick`]: ctx.efforts.length > 1 ? i / (ctx.efforts.length - 1) : 0 }
              })),
              h('div', { className: `${P}-sparks` },
                ...ctx.sparkles.map(s => h('i', {
                  key: s.key, className: `${P}-sp`,
                  style: { top: s.top, [`--b`]: s.b, [`--dur`]: s.dur, [`--delay`]: s.delay }
                }))),
              /* 到达绽放：以到达计数器为 key，因此挂载新 key 会让每颗 */
              ctx.bloom
                ? h('div', {
                    key: `bloom-${ctx.bloom}`, className: `${P}-bloom`, 'aria-hidden': true
                  },
                    h('i', { className: `${P}-halo` }),
                    ...ctx.bloomMotes.map(m => h('i', {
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

        /* Agent Teams：DSH 放在模型菜单根面板里的开关，在滑杆下方重建 */
        ctx.team.supported
          ? h('div', { className: `${P}-team` },
              h('span', { className: `${P}-teamLabel` },
                h('span', null, t('team')),
                h('button', {
                  type: 'button',
                  className: `${P}-teamInfo`,
                  ref: ctx.teamInfoBtnRef,
                  /* 可访问名只用简短的「Agent Teams」；整句说明交给 */
                  'aria-label': t('team'),
                  'aria-describedby': `${P}-team-tip`,
                  onPointerEnter: () => ctx.setTeamTipOn(true),
                  onPointerLeave: () => ctx.setTeamTipOn(false),
                  onFocus: () => ctx.setTeamTipOn(true),
                  onBlur: () => ctx.setTeamTipOn(false),
                  /* 提示卡的显隐完全交给 hover / focus：这里若再切一刀， */
                  onClick: event => { event.preventDefault(); event.stopPropagation(); }
                }, icon('info', `${P}-teamInfoIcon`))),
              h('button', {
                type: 'button', role: 'switch',
                className: `${P}-teamSwitch`,
                'aria-checked': ctx.team.enabled ? 'true' : 'false',
                'aria-label': t('team'),
                disabled: Boolean(ctx.locked || ctx.team.pending),
                onClick: () => ctx.team.toggle(!ctx.team.enabled)
              }))
          : null);
    }

    exports.renderModelsView = renderModelsView;
    exports.renderEffortView = renderEffortView;
    return module.exports;
  }
});
