// 脚手架回归测试：npx wikiloom 生成的站点骨架必须包含站点必需的真相源文件，
// 且**不得**带上只属于模板仓库自身的文档与截图。
//
// 运行：node --test tests/scaffold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function scaffold(name) {
  const dir = mkdtempSync(path.join(tmpdir(), 'wikiloom-test-'));
  const target = path.join(dir, 'site');
  execFileSync(process.execPath, [path.join(ROOT, 'bin', 'wikiloom.mjs'), name, target], {
    cwd: ROOT, stdio: 'pipe'
  });
  return target;
}

test('生成的站点包含设计系统基线与站点实例', () => {
  const site = scaffold('demo-site');
  const pkg = JSON.parse(readFileSync(path.join(site, 'package.json'), 'utf8'));
  try {
    const baseline = path.join(site, 'design-system', 'wikiloom', 'MASTER.md');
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

test('生成的站点 README 带当前版本标注，站点里跑 npm run check 才不会抛错', () => {
  const site = scaffold('marked-site');
  try {
    const readme = readFileSync(path.join(site, 'README.md'), 'utf8');
    const pkg = JSON.parse(readFileSync(path.join(site, 'package.json'), 'utf8'));
    // 与 scripts/sync-version.mjs 的匹配式保持一致
    assert.match(readme, /当前版本：\*\*V\d+\.\d+\.\d+\*\*/, 'README 应带当前版本标注');
    assert.ok(readme.includes('当前版本：**V' + pkg.version + '**'),
      '标注的版本应与站点 package.json 一致');
  } finally {
    rmSync(path.dirname(site), { recursive: true, force: true });
  }
});

test('生成的站点带站点自身可用的文档，但不带模板仓库的验收记录与截图', () => {
  const site = scaffold('docs-site');
  try {
    const docs = path.join(site, 'docs');
    const shipped = existsSync(docs) ? readdirSync(docs) : [];
    // 对任何新站点都成立的文档：随站点分发
    assert.ok(shipped.includes('acceptance.md'), 'acceptance.md 应随站点分发');
    assert.ok(shipped.includes('troubleshooting.md'), 'troubleshooting.md 应随站点分发');
    // 只属于模板仓库自身的：不得分发
    assert.ok(!shipped.includes('验收记录.md'), '模板仓库的验收记录不应随站点分发');
    assert.ok(!shipped.includes('screenshots'), '模板示例截图不应随站点分发');
    // 整个 docs/ 下不得出现指向别的仓库的叙述
    for (const file of shipped) {
      if (!file.endsWith('.md')) continue;
      const body = readFileSync(path.join(docs, file), 'utf8');
      assert.ok(!body.includes('ganmayou2333/hsr-knowledge-base'),
        file + ' 不应提到别的仓库');
    }
  } finally {
    rmSync(path.dirname(site), { recursive: true, force: true });
  }
});
