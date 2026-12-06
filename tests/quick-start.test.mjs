// 快速上手指南的回归测试：文档必须存在，且里面写的命令与站点实际行为一致。
// 文档最怕的是「写的时候对、改了之后错」，这里把关键事实钉住。
//
// 运行：node --test tests/quick-start.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pkg from '../package.json' with { type: 'json' }
import settings from '../wiki.config.json' with { type: 'json' }

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const GUIDE = path.join(ROOT, 'content', 'guide', 'quick-start.md')
const SCAFFOLD = path.join(ROOT, 'bin', 'wikiloom.mjs')
const read = (p) => fs.readFileSync(p, 'utf8')
const FENCE = '```'
const TICK = '`'

test('快速上手指南存在，且只有一个一级标题', () => {
  const text = read(GUIDE)
  assert.equal(text.split('\n').filter((l) => /^#\s+\S/.test(l)).length, 1)
})

test('指南写的 npm 命令都真实存在', () => {
  const text = read(GUIDE)
  const used = new Set([...text.matchAll(/npm run ([a-z:]+)/g)].map((m) => m[1]))
  assert.ok(used.size > 0, '指南应至少提到一条 npm 命令')
  for (const name of used) {
    assert.ok(pkg.scripts[name], '指南提到的 npm run ' + name + ' 不存在')
  }
})

test('指南提到的脚本入口与脚手架实际行为一致', () => {
  const text = read(GUIDE)
  const scaffold = read(SCAFFOLD)
  // 生成命令：指南与脚手架都要给出 npx wikiloom <站点名> 的形式
  assert.match(text, /npx wikiloom \S+/)
  assert.match(scaffold, /npx wikiloom <站点名> \[目标目录\]/)
  // 脚手架结束后提示的命令必须与指南一致
  for (const name of ['dev', 'check']) {
    assert.ok(scaffold.includes('npm run ' + name), '脚手架应提示 npm run ' + name)
    assert.ok(text.includes('npm run ' + name), '指南应包含 npm run ' + name)
  }
})

test('指南声明的 Node 版本要求与 package.json 一致', () => {
  const text = read(GUIDE)
  const required = pkg.engines.node.replace(/[^0-9]/g, '')
  assert.ok(text.includes('Node.js ' + required), '指南应写明 Node.js ' + required)
})

test('指南里的站内链接指向存在的页面', () => {
  const text = read(GUIDE)
  for (const m of text.matchAll(/\[[^\]]+\]\((\.\/?[^\s)]+)\)/g)) {
    const raw = m[1].replace(/^\.\//, '')
    const target = path.resolve(path.dirname(GUIDE), raw)
    assert.ok(fs.existsSync(target) || fs.existsSync(target + '.md'), '站内链接应指向存在的页面：' + m[1])
  }
})

test('指南已登记到导航与侧边栏', () => {
  assert.ok(settings.navigation['guide/quick-start'], '应登记侧边栏条目')
  assert.ok(settings.nav.some((n) => n.link === '/guide/quick-start'), '应登记顶部导航')
})

test('侧边栏排序不重复，快速上手排在最前', () => {
  const guide = settings.navigation.guide
  const orders = ['guide/quick-start', 'guide/first-page', 'guide/demo']
    .map((key) => settings.navigation[key].order)
  assert.equal(new Set(orders).size, orders.length, '同级条目不应共用同一个 order')
  assert.equal(settings.navigation['guide/quick-start'].order, 1)
  assert.ok(guide, 'guide 分组应存在')
})

test('代码块必须是真围栏，命令各占一行', () => {
  const text = read(GUIDE)
  // 被转义的反引号会让整段命令被压成一行内联代码
  assert.ok(!text.includes('\\' + TICK), '不该出现被转义的反引号')
  const lines = text.split(/\r?\n/)
  const fences = []
  lines.forEach((line, index) => {
    if (line.trim().startsWith(FENCE)) fences.push(index)
  })
  assert.ok(fences.length >= 4, '指南应至少有两个代码块，实际围栏数：' + fences.length)
  assert.equal(fences.length % 2, 0, '代码围栏必须成对出现')
  for (let i = 0; i < fences.length; i += 2) {
    const body = lines.slice(fences[i] + 1, fences[i + 1])
    assert.ok(body.length > 0, '代码块不应为空')
    for (const line of body) {
      // 一行里出现多个命令（用 ; 或 && 连接）说明被压成了一行
      assert.ok(!/;\s*\S|&&/.test(line), '代码块里的命令不应被压成一行：' + line.trim())
    }
  }
})
