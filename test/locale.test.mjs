/**
 * 词典完整性与 i18n 泄漏检查：
 *   1. zh/en 键集必须完全一致；
 *   2. client.js 中每个 t('...') 引用的键都必须存在；
 *   3. 同一个键的中英模板必须携带同一组 {placeholder}；
 *   4. 剔除注释与 zh 词典后，源码里不应再有 CJK 文案（防止再次硬编码中文）。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadPlugin } from './loader.mjs';

const source = readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8');

const plugin = loadPlugin(source);
let dicts = null;
plugin.apply({
  effect(fn) { fn(); },
  locale: { register(namespace, dictionaries) { dicts = dictionaries; } },
  slots: { inject() {} }
});

test('zh/en 词典键集完全一致', () => {
  const zh = Object.keys(dicts.zh).sort();
  const en = Object.keys(dicts.en).sort();
  assert.equal(JSON.stringify(zh), JSON.stringify(en));
  assert.ok(zh.length > 20, `unexpected dictionary size: ${zh.length}`);
});

test('源码中 t() 引用的键全部存在', () => {
  const used = new Set();
  for (const call of source.matchAll(/(?<![\w.])t\(([^)]*)\)/g)) {
    for (const literal of call[1].matchAll(/'([^']+)'/g)) used.add(literal[1]);
  }
  assert.ok(used.size > 10, `t() keys found: ${used.size}`);
  const missing = [...used].filter(key => !(key in dicts.zh) || !(key in dicts.en));
  assert.deepEqual(missing, []);
});

test('同一键的中英模板占位符一致', () => {
  const placeholders = value => [...String(value).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
  for (const key of Object.keys(dicts.zh)) {
    assert.equal(
      JSON.stringify(placeholders(dicts.zh[key])),
      JSON.stringify(placeholders(dicts.en[key])),
      `placeholder mismatch for ${key}`
    );
  }
});

test('源码（注释与 zh 词典之外）没有硬编码中文文案', () => {
  const withoutComments = stripComments(source)
    .replace(/const zh = \{[\s\S]*?\n {4}\};/, '');
  const offenders = [...withoutComments.matchAll(/[^\n]*[\u4e00-\u9fff][^\n]*/g)]
    .map(m => m[0].trim())
    .filter(Boolean);
  assert.deepEqual(offenders, []);
});

/** 去掉 /* … *\/ 与 // 行注释；识别字符串/模板串以免误删。 */
function stripComments(input) {
  let out = '';
  let i = 0;
  let quote = null;
  while (i < input.length) {
    const ch = input[i];
    if (quote) {
      out += ch;
      if (ch === '\\') { out += input[i + 1] ?? ''; i += 2; continue; }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; out += ch; i += 1; continue; }
    if (ch === '/' && input[i + 1] === '/') {
      const end = input.indexOf('\n', i);
      i = end === -1 ? input.length : end;
      continue;
    }
    if (ch === '/' && input[i + 1] === '*') {
      const end = input.indexOf('*/', i + 2);
      i = end === -1 ? input.length : end + 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}
