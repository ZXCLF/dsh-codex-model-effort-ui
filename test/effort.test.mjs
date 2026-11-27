/**
 * 强度领域纯函数的单测：阶梯归类、颜色混合、排序、峰值判定、滑轨映射，
 * 以及调色板的三道对比度底线（A/B/C，见 client.effort.js 的注释）。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadChunk } from './loader.mjs';

const U = loadChunk('client.effort.js');
const LADDER = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];

test('effortBucket 覆盖阶梯别名并忽略大小写/空白', () => {
  assert.equal(U.effortBucket('off'), 'off');
  assert.equal(U.effortBucket('none'), 'off');
  assert.equal(U.effortBucket('关闭'), 'off');
  assert.equal(U.effortBucket('无'), 'off');
  assert.equal(U.effortBucket('MINIMAL'), 'minimal');
  assert.equal(U.effortBucket(' mid '), 'medium');
  assert.equal(U.effortBucket('medium'), 'medium');
  assert.equal(U.effortBucket('extra-high'), 'xhigh');
  assert.equal(U.effortBucket('ultra'), 'max');
  assert.equal(U.effortBucket('unknown-level'), null);
  assert.equal(U.effortBucket(undefined), null);
  assert.equal(U.effortBucket(null), null);
});

test('mixHex 线性混合且端点精确', () => {
  assert.equal(U.mixHex('#000000', '#ffffff', 0), '#000000');
  assert.equal(U.mixHex('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(U.mixHex('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(U.mixHex('#112233', '#445566', 0.5), '#2b3c4d');
  assert.equal(U.mixHex('#3a83f7', '#ffffff', 0.42), '#8db7fa');
});

test('sortEfforts 按 Codex 阶梯排序，未知 id 排在已知档位之后', () => {
  const list = [
    { id: 'max' }, { id: 'low' }, { id: 'unknown' }, { id: 'medium' }, { id: 'xhigh' }
  ];
  /* vm 沙箱里的数组来自另一个 realm，用 JSON 比较避免原型差异。 */
  assert.equal(
    JSON.stringify(U.sortEfforts(list).map(e => e.id)),
    JSON.stringify(['low', 'medium', 'xhigh', 'max', 'unknown'])
  );
  assert.equal(U.sortEfforts(undefined).length, 0);
  assert.equal(U.sortEfforts(null).length, 0);
});

test('isPeakId 只认 Ultra 档 id', () => {
  assert.equal(U.isPeakId('max'), true);
  assert.equal(U.isPeakId(' Ultra '), true);
  assert.equal(U.isPeakId('xhigh'), false);
  assert.equal(U.isPeakId(undefined), false);
});

test('滑轨映射：15px 内缩、两端夹取、无坐标回退当前档位', () => {
  const box = { left: 100, width: 272 }; // 可移动区间 242px
  assert.equal(U.KNOB_INSET, 15);
  assert.equal(U.fractionAt(100 + 15, box), 0);
  assert.equal(U.fractionAt(100 + 15 + 242, box), 1);
  assert.equal(U.fractionAt(0, box), 0);
  assert.equal(U.fractionAt(9999, box), 1);
  assert.equal(U.fractionAt(200, { width: 30 }), 0);

  assert.equal(U.nearestIndex(100 + 15, box, 3, 2), 0);
  assert.equal(U.nearestIndex(100 + 15 + 121, box, 3, 0), 1);
  assert.equal(U.nearestIndex(100 + 15 + 242, box, 3, 0), 2);
  assert.equal(U.nearestIndex(Number.NaN, box, 3, 2), 2);
  assert.equal(U.nearestIndex(200, box, 1, 0), 0);

  assert.equal(U.stopFraction(0, 3), 0);
  assert.equal(U.stopFraction(1, 3), 0.5);
  assert.equal(U.stopFraction(2, 3), 1);
  assert.equal(U.stopFraction(0, 1), 0);
});

test('调色板满足三道 WCAG 底线（A >= 2.5，B >= 2.2，C >= 4.5）', () => {
  const luminance = (hex) => {
    const channel = (i) => {
      const v = parseInt(hex.substr(i, 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  };
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const surfaces = {
    light: { rail: U.RAIL_BASE_LIGHT, card: '#f8f9fa', knob: '#ffffff' },
    dark: { rail: U.RAIL_BASE_DARK, card: '#353638', knob: '#f9fafb' }
  };
  for (const dark of [false, true]) {
    const s = dark ? surfaces.dark : surfaces.light;
    for (const id of LADDER) {
      const fill = U.fillFor(id, dark);
      const ink = U.inkFor(id, dark);
      assert.ok(contrast(fill, s.rail) >= 2.5, `${id} A(${dark ? 'dark' : 'light'})=${contrast(fill, s.rail).toFixed(2)}`);
      assert.ok(contrast(s.knob, fill) >= 2.2, `${id} B(${dark ? 'dark' : 'light'})=${contrast(s.knob, fill).toFixed(2)}`);
      assert.ok(contrast(ink, s.card) >= 4.5, `${id} C(${dark ? 'dark' : 'light'})=${contrast(ink, s.card).toFixed(2)}`);
    }
  }
});

test('星尘/绽放生成是确定性的且尺寸固定', () => {
  const a = U.buildSparkles(22);
  const b = U.buildSparkles(22);
  assert.equal(a.length, 22);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  const bloom = U.buildBloom(U.BLOOM_COUNT);
  assert.equal(bloom.length, U.BLOOM_COUNT);
  assert.equal(JSON.stringify(bloom), JSON.stringify(U.buildBloom(U.BLOOM_COUNT)));
  // 只向左展开：所有 x1 都为负
  for (const mote of bloom) assert.ok(parseFloat(mote.x1) < 0, `x1=${mote.x1}`);
});
