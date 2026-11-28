/**
 * Codex 模型 + 推理强度选择器 —— 强度领域纯函数分块。
 *
 * 从 client.js 拆出的可独立测试部分：强度阶梯、逐档调色板、颜色混合、
 * 滑轨指针映射，以及确定性的星尘/绽放生成器。这里不依赖 React 或 DOM，
 * 因此可以用 Node 直接加载并测试（见 test/effort.test.mjs）。
 * client.js 通过 `require.async('./client.effort.js')` 懒加载本分块。
 */
window.__ModuleLoader__.load({
  id: 'dsh-codex-model-effort-ui',
  chunk: 'client.effort.js',
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;

    /* ------------------------------------------------------------------ *
     * 强度阶梯 —— 把 Codex 的措辞套用到 DSH 上报的任意 id 上。
     *
     * 原始 Codex 滑杆是五个等距档位，标签为 轻度 / 中 / 高 / 极高 / Ultra。
     * 我们沿用该阶梯来排序，对无法识别的 id 则回退到模型自身的 `name`。
     * ------------------------------------------------------------------ */
    const EFFORT_ORDER = [
      'off', 'none', 'minimal', 'low', 'medium', 'mid',
      'high', 'xhigh', 'extra-high', 'max', 'ultra'
    ];
    /* 上述 id 与本地化标签的映射关系。 */
    const EFFORT_KEY = {
      off: 'effort.off', none: 'effort.off', minimal: 'effort.minimal',
      low: 'effort.low', medium: 'effort.medium', mid: 'effort.medium',
      high: 'effort.high', xhigh: 'effort.xhigh', 'extra-high': 'effort.xhigh',
      max: 'effort.max', ultra: 'effort.max'
    };
    /* “Ultra”档：唯一会把滑轨变紫并举起配额警告的档位。与原始应用一致，
     * 按 id 判定，因此一个 3 档模型（light/high）绝不会伪造出 Ultra 档。 */
    const PEAK_IDS = ['max', 'ultra'];
    const isPeakId = id => PEAK_IDS.includes(String(id ?? '').toLowerCase().trim());

    /* ------------------------------------------------------------------ *
     * 各强度对应的调色板。
     *
     * 每个数值都通过了三道 WCAG 底线，并由 `test/effort.test.mjs` 按主题
     * 分别验证（出厂深色卡片 #2a2b2e 与浅色卡片 #f8f9fa 的合成亮度相差约
     * 13:1，没有单一色阶能同时服务两者）：
     *   A. 填充色 vs 未填充滑轨                        >= 2.5
     *   B. 圆钮 vs 填充色                              >= 2.2
     *   C. 标题墨色 vs 卡片                            >= 4.5  —— AA 正文文本
     *
     * `minimal` 在浅色模式下不能是真正偏浅的蓝色：任何比约 #4a8ef8 更浅的
     * 颜色都会跌破底线 A，在浅色滑轨上被冲淡。“低能量”的感觉因此来自
     * 墨色与饱和度，而不是明度。
     *
     * `off` 刻意采用中性石板灰——关闭档不能显得“有能量”，也不能被误认为
     * 淡紫色的 Ultra。
     * ------------------------------------------------------------------ */
    /* 色阶按色相而非明度排序：216.6deg -> 263.9deg，随强度上升由蓝漂向紫。
     * 亮度被刻意设计为非单调——相同饱和度下紫色天生比蓝色更暗，若强求
     * 逐渐变暗的色阶，`max` 就得向粉色去饱和，不再像“Ultra”。`max` 转而
     * 取紫色对中最亮的那个，正好适合峰值档位。
     * 所有填充色相对未填充滑轨都满足 >= 2.5。 */
    const EFFORT_FILL = {
      off: '#8a8a8f', minimal: '#4a8ef8', low: '#3a83f7', medium: '#4a72f2',
      high: '#5f5ce8', xhigh: '#7b48e8', max: '#914ef6'
    };
    const EFFORT_INK = {
      off: '#707073', minimal: '#2b62bd', low: '#2f6fd0', medium: '#3a55b8',
      high: '#4a3fc0', xhigh: '#6a35c8', max: '#8b46ee'
    };
    /* ------------------------------------------------------------------ *
     * 深色调色板 —— 按档位针对出厂深色表面求解
     * （`@deepseek-ai/dsh-client-ui-theme`，v0.2.0-rc.2）：
     *   卡片  = --dsw-specific-menu #43454a73 叠在页面 #151517 上 -> #2a2b2e
     *   卡片 token 回退 = --dsw-alias-bg-layer-2            -> #2c2c2e
     *   卡片上界        = --dsw-alias-bg-layer-3            -> #353638
     *   滑轨  = --dsw-alias-bg-layer-1（内凹槽）            -> #232324
     *   圆钮  = --dsw-alias-label-primary（亮色圆片）       -> #f9fafb
     * 墨色以最亮的表面（#353638）为基准校验，因此在组件可能被绘制的任何
     * 位置都满足 4.5。
     *
     * 色阶保留浅色调色板的色相轴（216 -> 264deg，蓝到紫），但反转了能量
     * 读法：浅色模式下强度读作逐渐加深的墨色，而在深色卡片上越暗的墨色越
     * 不明显，因此相对亮度随强度上升 0.245 -> 0.383。填充色保持在圆钮亮度
     * 之下，圆钮仍能从填充色中分辨；墨色则高于所有深色表面，档位名称不会
     * 消失。
     * ------------------------------------------------------------------ */
    const EFFORT_FILL_DARK = {
      off: '#737378', minimal: '#3684ff', low: '#448dff', medium: '#6e90ff',
      high: '#928fff', xhigh: '#b18dff', max: '#bd91ff'
    };
    const EFFORT_INK_DARK = {
      off: '#a9a9ae', minimal: '#73a9ff', low: '#76aafe', medium: '#8ba7ff',
      high: '#a4a2ff', xhigh: '#bc9cff', max: '#c39bff'
    };
    /* 未知 id 落在 `low` 与 `high` 之间，使自定义档位仍可读。 */
    const FILL_FALLBACK = '#3a83f7';
    const INK_FALLBACK = '#2f6fd0';
    const FILL_FALLBACK_DARK = '#448dff';
    const INK_FALLBACK_DARK = '#76aafe';

    /** 某个强度 id 属于阶梯的哪一档（用于调色板）。 */
    function effortBucket(id) {
      const k = String(id ?? '').toLowerCase().trim();
      if (['off', 'none', '关闭', '无'].includes(k)) return 'off';
      if (k === 'minimal') return 'minimal';
      if (k === 'low') return 'low';
      if (k === 'medium' || k === 'mid') return 'medium';
      if (k === 'high') return 'high';
      if (k === 'xhigh' || k === 'extra-high') return 'xhigh';
      if (k === 'max' || k === 'ultra') return 'max';
      return null;
    }
    function fillFor(id, dark) {
      const b = effortBucket(id);
      if (b) return (dark ? EFFORT_FILL_DARK : EFFORT_FILL)[b];
      return dark ? FILL_FALLBACK_DARK : FILL_FALLBACK;
    }
    function inkFor(id, dark) {
      const b = effortBucket(id);
      if (b) return (dark ? EFFORT_INK_DARK : EFFORT_INK)[b];
      return dark ? INK_FALLBACK_DARK : INK_FALLBACK;
    }
    /** 把十六进制颜色按 `t`（0..1）向另一颜色混合。用于滑轨轨道。 */
    function mixHex(a, b, t) {
      const pa = [1, 3, 5].map(i => parseInt(a.substr(i, 2), 16));
      const pb = [1, 3, 5].map(i => parseInt(b.substr(i, 2), 16));
      const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
      return '#' + out.map(v => v.toString(16).padStart(2, '0')).join('');
    }
    /* 自检：非线性的混合会悄悄破坏轨道的底线 A。只告警、不抛错——插件其余
     * 部分是 fail-open 的，这条数学假设即使失效也不该让整个座位加载失败。 */
    if (mixHex('#000000', '#ffffff', 0.5) !== '#808080') {
      console.warn('dsh-codex-model-effort-ui: mixHex 自检失败——颜色混合不是线性的，轨道底色可能偏离预期');
    }

    const RAIL_BASE_LIGHT = '#e8e7e8';   // 测量自原始录像
    const RAIL_BASE_DARK = '#232324';    // --dsw-alias-bg-layer-1（内凹槽）
    /* 把档位颜色的 22% 叠到滑轨底色上——与浅色主题一直使用的混合比例相同，
     * 只是底色现在会随主题取正确值。 */
    const TRACK_TINT = 0.22;

    /** 当前主题下滑轨未填充部分的底色。 */
    function railBase(dark) {
      return dark ? RAIL_BASE_DARK : RAIL_BASE_LIGHT;
    }
    /** 着色后的轨道：底色按 22% 混向当前档位的填充色。 */
    function trackFor(fill, dark) {
      return mixHex(railBase(dark), fill, TRACK_TINT);
    }

    function rank(id) {
      const i = EFFORT_ORDER.indexOf(String(id).toLowerCase().trim());
      return i === -1 ? 50 : i;
    }
    /** 按 Codex 阶梯顺序排序模型声明的强度项。 */
    function sortEfforts(list) {
      return [...(list || [])].sort((a, b) => rank(a.id) - rank(b.id));
    }
    /** 强度的本地化标签；无法匹配时回退到模型自身的名称。 */
    function effortLabel(effort, t) {
      if (!effort) return '';
      const key = EFFORT_KEY[String(effort.id).toLowerCase().trim()];
      if (key) {
        const translated = t(key);
        // 键缺失时 locale 查找会把键名原样返回
        if (translated && translated !== key) return translated;
      }
      return effort.name || effort.id;
    }

    /* ------------------------------------------------------------------ *
     * 滑轨指针映射（纯函数，便于单测）。圆钮中心在
     * [KNOB_INSET, width - KNOB_INSET] 上移动，因此指针映射到同一内缩
     * 区间上的 0..1 比例。
     * ------------------------------------------------------------------ */
    const KNOB_INSET = 15;
    const RAIL_MIN_WIDTH = KNOB_INSET * 2;

    function fractionAt(clientX, box) {
      if (!box || box.width <= RAIL_MIN_WIDTH) return 0;
      const travel = box.width - RAIL_MIN_WIDTH;
      return Math.max(0, Math.min(1, (clientX - box.left - KNOB_INSET) / travel));
    }
    /* 缺失/非数值坐标只能表示“没有指针位置”，解析为当前档位让调用方留在
     * 阶梯上；否则 nearestIndex(NaN) 会得到 NaN 并把圆钮甩出轨道。 */
    function nearestIndex(clientX, box, count, index) {
      if (count < 2) return 0;
      if (!Number.isFinite(clientX)) return Math.max(0, index);
      return Math.round(fractionAt(clientX, box) * (count - 1));
    }
    /** 指定档位索引对应的比例（阶梯吸附到的值）。 */
    function stopFraction(i, count) {
      return count > 1 ? i / (count - 1) : 0;
    }

    /* ------------------------------------------------------------------ *
     * 星尘 —— 确定性生成（不用 Math.random），因此重新渲染绝不会重新洗牌。
     * 相位使用低差异序列；高度用单独的哈希，圆点不会排成对角线。
     * ------------------------------------------------------------------ */
    const PHI = 0.6180339887498949;
    function hash01(n) {
      const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    }
    function buildSparkles(count) {
      const out = [];
      for (let i = 0; i < count; i++) {
        const b = 0.5 + 0.5 * hash01(i * 7 + 3);
        out.push({
          key: i,
          top: (8 + 84 * hash01(i * 13 + 5)).toFixed(1) + '%',
          b: b.toFixed(2),
          dur: (1.6 + 2.4 * hash01(i * 3 + 11)).toFixed(2) + 's',
          delay: (-(i * PHI % 1) * 4).toFixed(2) + 's'
        });
      }
      return out;
    }

    /* ------------------------------------------------------------------ *
     * 到达绽放 —— 圆钮抵达最右端档位时触发的一次性粒子爆发。与上面的星尘
     * 遵循同样的确定性规则：每个角度、半径、尺寸和生命周期都由哈希决定，
     * 因此爆发中途重新渲染不会重新洗牌，两个会话渲染出的效果完全一致。
     *
     * 几何遵循测量结果（见 CSS 块）：粒子从圆钮边缘出发，在
     * rx≈44px / ry≈22px 处消亡，直径 3-5px，只向左展开，因此任何宽度下
     * 爆发都留在卡片内。
     * ------------------------------------------------------------------ */
    const BLOOM_COUNT = 18;
    function buildBloom(count) {
      const out = [];
      for (let i = 0; i < count; i++) {
        /* 只在左半平面展开粒子（圆钮停在卡片右缘，整圆会被裁掉一半），并
           把它们推离纯水平带：横直向左的粒子会画在鲜艳的填充色上而消失，
           向上或向下倾斜的则落在卡片浅色表面上，清晰可见。
           左右交替使爆发像录像中一样对称。 */
        const side = i % 2 === 0 ? 1 : -1;                  // +1 向下，-1 向上
        const t = hash01(i * 5 + 2);
        const deg = side > 0
          ? 108 + 56 * t                                    // 108..164 左下
          : 180 + (72 - 56 * t);                            // 196..252 左上
        const ang = deg * Math.PI / 180;
        const near = 9 + 5 * hash01(i * 11 + 7);            // 离开圆钮边缘
        const far = 0.72 + 0.55 * hash01(i * 17 + 3);       // 到达距离的比例
        const rx = 34 + 12 * hash01(i * 23 + 13);           // 横向 34..46px
        const ry = 20 + 9 * hash01(i * 29 + 19);            // 纵向 20..29px
        out.push({
          key: i,
          x0: (Math.cos(ang) * near).toFixed(1) + 'px',
          y0: (Math.sin(ang) * near).toFixed(1) + 'px',
          x1: (Math.cos(ang) * rx * far).toFixed(1) + 'px',
          y1: (Math.sin(ang) * ry * far).toFixed(1) + 'px',
          sz: (3.4 + 2.6 * hash01(i * 31 + 5)).toFixed(1) + 'px',
          bmax: (0.70 + 0.30 * hash01(i * 37 + 23)).toFixed(2),
          bd: (0.6 + 0.3 * hash01(i * 41 + 11)).toFixed(2) + 's',
          bdel: (0.05 * hash01(i * 43 + 17)).toFixed(3) + 's'
        });
      }
      return out;
    }

    exports.EFFORT_ORDER = EFFORT_ORDER;
    exports.EFFORT_KEY = EFFORT_KEY;
    exports.PEAK_IDS = PEAK_IDS;
    exports.isPeakId = isPeakId;
    exports.EFFORT_FILL = EFFORT_FILL;
    exports.EFFORT_INK = EFFORT_INK;
    exports.EFFORT_FILL_DARK = EFFORT_FILL_DARK;
    exports.EFFORT_INK_DARK = EFFORT_INK_DARK;
    exports.RAIL_BASE_LIGHT = RAIL_BASE_LIGHT;
    exports.RAIL_BASE_DARK = RAIL_BASE_DARK;
    exports.TRACK_TINT = TRACK_TINT;
    exports.railBase = railBase;
    exports.trackFor = trackFor;
    exports.effortBucket = effortBucket;
    exports.fillFor = fillFor;
    exports.inkFor = inkFor;
    exports.mixHex = mixHex;
    exports.rank = rank;
    exports.sortEfforts = sortEfforts;
    exports.effortLabel = effortLabel;
    exports.KNOB_INSET = KNOB_INSET;
    exports.fractionAt = fractionAt;
    exports.nearestIndex = nearestIndex;
    exports.stopFraction = stopFraction;
    exports.BLOOM_COUNT = BLOOM_COUNT;
    exports.buildSparkles = buildSparkles;
    exports.buildBloom = buildBloom;
    return module.exports;
  }
});
