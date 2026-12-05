// 示例页面回归测试：demo 页必须存在、满足内容规则，并覆盖模板支持的排版写法。
//
// 运行：node --test tests/demo-page.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEMO = path.join(ROOT, 'content', 'guide', 'demo.md');
const ASSET = path.join(ROOT, 'content', 'public', 'assets', 'demo-pipeline.svg');
const CONFIG = path.join(ROOT, 'wiki.config.json');

const read = p => fs.readFileSync(p, 'utf8');

test('示例页面存在且只有一个一级标题', () => {
  const text = read(DEMO);
  const h1 = text.split('\n').filter(l => /^#\s+\S/.test(l));
  assert.equal(h1.length, 1, '示例页应恰好有一个一级标题');
});

test('示例页面覆盖模板支持的排版写法', () => {
  const text = read(DEMO);
  assert.match(text, /^##\s+/m, '应含二级标题');
  assert.match(text, /^###\s+/m, '应含三级标题');
  assert.match(text, /^\|\s*[^|]+\|/m, '应含表格');
  assert.match(text, /^- \[[ x]\]\s+/m, '应含任务列表');
  assert.match(text, /^```[a-z]+$/m, '应含带语言标注的代码块');
  assert.match(text, /^>\s+/m, '应含引用块');
  assert.match(text, /!\[[^\]]*\]\(/, '应含图片');
  assert.match(text, /^:::\s+\w+/m, '应含提示块');
});

test('示例页面引用的图片确实存在', () => {
  const text = read(DEMO);
  for (const m of text.matchAll(/!\[[^\]]*\]\(([^\s)]+)\)/g)) {
    const target = m[1].replace(/^<|>$/g, '');
    if (/^(https?:|data:)/i.test(target)) continue;
    const resolved = target.startsWith('/')
      ? path.join(ROOT, 'content', 'public', target.slice(1))
      : path.resolve(path.dirname(DEMO), target);
    assert.ok(fs.existsSync(resolved), `图片应存在：${target}`);
  }
});

test('示例页面附件符合类型与大小限制', () => {
  const settings = JSON.parse(read(CONFIG));
  const ext = path.extname(ASSET).toLowerCase();
  assert.ok(settings.attachments.allowedExtensions.includes(ext), `附件类型应被允许：${ext}`);
  assert.ok(fs.statSync(ASSET).size <= settings.attachments.maxBytes, '附件不应超过大小上限');
});

test('示例页面已登记到导航', () => {
  const settings = JSON.parse(read(CONFIG));
  assert.ok(settings.navigation['guide/demo'], '应登记侧边栏条目');
  assert.ok(settings.nav.some(n => n.link === '/guide/demo'), '应登记顶部导航');
});

test('示例页面内的站内链接指向存在的页面', () => {
  const text = read(DEMO);
  for (const m of text.matchAll(/\[[^\]]+\]\((\.\/?[^\s)]+)\)/g)) {
    const raw = m[1].replace(/^\.\//, '');
    // 页面链接可以省略 .md 后缀（VitePress 两种写法都解析）
    const target = path.resolve(path.dirname(DEMO), raw);
    const exists = fs.existsSync(target) || fs.existsSync(target + '.md');
    assert.ok(exists, `站内链接应指向存在的页面：${m[1]}`);
  }
});
