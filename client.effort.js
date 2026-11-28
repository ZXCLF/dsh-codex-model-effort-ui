window.__ModuleLoader__.load({
  id: 'dsh-codex-model-effort-ui',
  chunk: 'client.effort.js',
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;

    /* ------------------------------------------------------------ */
    const EFFORT_ORDER = [
      'off', 'none', 'minimal', 'low', 'medium', 'mid',
      'high', 'xhigh', 'extra-high', 'max', 'ultra'
    ];
    /* 上述 id 与本地化标签的映射关系 */
    const EFFORT_KEY = {
      off: 'effort.off', none: 'effort.off', minimal: 'effort.minimal',
      low: 'effort.low', medium: 'effort.medium', mid: 'effort.medium',
      high: 'effort.high', xhigh: 'effort.xhigh', 'extra-high': 'effort.xhigh',
      max: 'effort.max', ultra: 'effort.max'
    };
    /* “Ultra”档：唯一会把滑轨变紫并举起配额警告的档位 */
    const PEAK_IDS = ['max', 'ultra'];
    const isPeakId = id => PEAK_IDS.includes(String(id ?? '').toLowerCase().trim());

    /* ------------------------------------------------------------ */
    /* 色阶按色相而非明度排序：216.6deg -> 263.9deg，随强度上升由蓝漂向紫 */
    const EFFORT_FILL = {
      off: '#8a8a8f', minimal: '#4a8ef8', low: '#3a83f7', medium: '#4a72f2',
      high: '#5f5ce8', xhigh: '#7b48e8', max: '#914ef6'
    };
    const EFFORT_INK = {
      off: '#707073', minimal: '#2b62bd', low: '#2f6fd0', medium: '#3a55b8',
      high: '#4a3fc0', xhigh: '#6a35c8', max: '#8b46ee'
    };
    /* ------------------------------------------------------------ */
    const EFFORT_FILL_DARK = {
      off: '#737378', minimal: '#3684ff', low: '#448dff', medium: '#6e90ff',
      high: '#928fff', xhigh: '#b18dff', max: '#bd91ff'
    };
    const EFFORT_INK_DARK = {
      off: '#a9a9ae', minimal: '#73a9ff', low: '#76aafe', medium: '#8ba7ff',
      high: '#a4a2ff', xhigh: '#bc9cff', max: '#c39bff'
    };
    /* 未知 id 落在 `low` 与 `high` 之间，使自定义档位仍可读 */
    const FILL_FALLBACK = '#3a83f7';
    const INK_FALLBACK = '#2f6fd0';
    const FILL_FALLBACK_DARK = '#448dff';
    const INK_FALLBACK_DARK = '#76aafe';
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
    function mixHex(a, b, t) {
      const pa = [1, 3, 5].map(i => parseInt(a.substr(i, 2), 16));
      const pb = [1, 3, 5].map(i => parseInt(b.substr(i, 2), 16));
      const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
      return '#' + out.map(v => v.toString(16).padStart(2, '0')).join('');
    }
    /* 自检：非线性的混合会悄悄破坏轨道的底线 A */
    if (mixHex('#000000', '#ffffff', 0.5) !== '#808080') {
      console.warn('dsh-codex-model-effort-ui: mixHex 自检失败——颜色混合不是线性的，轨道底色可能偏离预期');
    }

    const RAIL_BASE_LIGHT = '#e8e7e8';   // 测量自原始录像
    const RAIL_BASE_DARK = '#232324';    // --dsw-alias-bg-layer-1（内凹槽）
    /* 把档位颜色的 22% 叠到滑轨底色上——与浅色主题一直使用的混合比例相同， */
    const TRACK_TINT = 0.22;
    function railBase(dark) {
      return dark ? RAIL_BASE_DARK : RAIL_BASE_LIGHT;
    }
    function trackFor(fill, dark) {
      return mixHex(railBase(dark), fill, TRACK_TINT);
    }

    function rank(id) {
      const i = EFFORT_ORDER.indexOf(String(id).toLowerCase().trim());
      return i === -1 ? 50 : i;
    }
    function sortEfforts(list) {
      return [...(list || [])].sort((a, b) => rank(a.id) - rank(b.id));
    }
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

    /* ------------------------------------------------------------ */
    const KNOB_INSET = 15;
    const RAIL_MIN_WIDTH = KNOB_INSET * 2;

    function fractionAt(clientX, box) {
      if (!box || box.width <= RAIL_MIN_WIDTH) return 0;
      const travel = box.width - RAIL_MIN_WIDTH;
      return Math.max(0, Math.min(1, (clientX - box.left - KNOB_INSET) / travel));
    }
    /* 缺失/非数值坐标只能表示“没有指针位置”，解析为当前档位让调用方留在 */
    function nearestIndex(clientX, box, count, index) {
      if (count < 2) return 0;
      if (!Number.isFinite(clientX)) return Math.max(0, index);
      return Math.round(fractionAt(clientX, box) * (count - 1));
    }
    function stopFraction(i, count) {
      return count > 1 ? i / (count - 1) : 0;
    }

    /* ------------------------------------------------------------ */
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

    /* ------------------------------------------------------------ */
    const BLOOM_COUNT = 18;
    function buildBloom(count) {
      const out = [];
      for (let i = 0; i < count; i++) {
        /* 只在左半平面展开粒子（圆钮停在卡片右缘，整圆会被裁掉一半），并 */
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
