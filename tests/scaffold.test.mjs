// 脚手架回归测试：npx wikiforge 生成的站点骨架必须包含站点必需的真相源文件。
//
// 运行：node --test tests/scaffold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function scaffold(name) {
  const dir = mkdtempSync(path.join(tmpdir(), 'wikiforge-test-'));
  const target = path.join(dir, 'site');
  execFileSync(process.execPath, [path.join(ROOT, 'bin', 'wikiforge.mjs'), name, target], {
    cwd: ROOT, stdio: 'pipe'
  });
  return target;
}

test('生成的站点包含设计系统基线与站点实例', () => {
  const site = scaffold('demo-site');
  const pkg = JSON.parse(readFileSync(path.join(site, 'package.json'), 'utf8'));
  try {
    const baseline = path.join(site, 'design-system', 'wikiforge', 'MASTER.md');
    const instance = path.join(site, 'docs', 'design-system', 'MASTER.md');
    assert.ok(existsSync(baseline), '基线文件应随站点生成');
    assert.ok(existsSync(instance), '站点实例文件应随站点生成');
    const text = readFileSync(instance, 'utf8');
    assert.ok(text.includes('demo-site'), '实例应写入站点名');
    assert.ok(text.includes('令牌覆盖'), '实例应留出令牌覆盖表');
    assert.ok(text.includes('冻结面'), '实例应留出冻结面清单');
    assert.ok(!text.includes('{{SITE_NAME}}'), '占位符应被替换');
    assert.ok(!text.includes('{{SITE_VERSION}}'), '版本占位符应被替换');
    assert.ok(text.includes(pkg.version), '实例应写入当前版本号');
  } finally {
    rmSync(path.dirname(site), { recursive: true, force: true });
  }
});

test('生成的站点配置与包名使用站点名', () => {
  const site = scaffold('my-wiki');
  try {
    const pkg = JSON.parse(readFileSync(path.join(site, 'package.json'), 'utf8'));
    assert.equal(pkg.name, 'my-wiki');
    assert.equal(pkg.private, true);
    const config = JSON.parse(readFileSync(path.join(site, 'wiki.config.json'), 'utf8'));
    assert.equal(config.title, 'my-wiki');
  } finally {
    rmSync(path.dirname(site), { recursive: true, force: true });
  }
});
