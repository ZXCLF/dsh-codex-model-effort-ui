/**
 * package.json 与磁盘一致性检查。
 *
 * `files` 是白名单：漏列的文件不会打进 tarball，导致 `require.async` 在
 * npm 安装的副本里找不到分块。这里断言 client.js 里每一处
 * `require.async('./x.js')` 都在 `files` 白名单里，且白名单里的文件确实存在。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const read = name => readFileSync(join(root, name), 'utf8');

const pkg = JSON.parse(read('package.json'));
const files = pkg.files ?? [];
const required = [...read('client.js').matchAll(/require\.async\(\s*'\.\/([^']+)'\s*\)/g)]
  .map(m => m[1]);

test('client.js 至少懒加载一个分块', () => {
  assert.ok(required.length > 0, '未找到 require.async 调用');
});

test('所有懒加载分块都在 files 白名单里', () => {
  const missing = required.filter(name => !files.includes(name));
  assert.deepEqual(missing, [], `这些分块不会打进 npm tarball：${missing.join(', ')}`);
});

test('files 白名单里的文件都存在', () => {
  const missing = files.filter(name => !existsSync(join(root, name)));
  assert.deepEqual(missing, [], `files 里列了不存在的文件：${missing.join(', ')}`);
});
