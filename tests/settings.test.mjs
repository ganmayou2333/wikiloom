import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { accentColor, siteHead, resolveCredit, resolveBadges, versionLabel, generator } from '../content/.vitepress/site.mjs'
import { MARKS, MARK_IDS } from '../content/.vitepress/marks.mjs'
import settings from '../wiki.config.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))

test('theme-color 元标签跟随 accentColor 配置，而不是写死的颜色', () => {
  assert.match(accentColor, /^#[0-9a-f]{6}$/i)
  assert.equal(accentColor, settings.accentColor)
  assert.deepEqual(siteHead[0], ['meta', { name: 'theme-color', content: accentColor }])
})

test('application-name 元标签对外声明框架与版本号', () => {
  assert.equal(versionLabel, `v${pkg.version}`)
  assert.equal(generator, `wikiloom v${pkg.version}`)
  assert.deepEqual(siteHead[1], ['meta', { name: 'application-name', content: generator }])
})

test('页脚署名附带当前版本号', () => {
  assert.equal(resolveCredit({ showCredit: true, footer: '署名' }), `署名 · v${pkg.version}`)
  assert.equal(resolveCredit({ showCredit: false, footer: '署名' }), null)
  assert.equal(resolveCredit({ showCredit: true, footer: '' }), null)
  assert.equal(resolveCredit(null), null)
})

test('页脚徽章按配置解析，无配置时不产生徽章', () => {
  assert.deepEqual(resolveBadges(null), [])
  assert.deepEqual(resolveBadges({}), [])
  assert.deepEqual(resolveBadges({ badges: '不是数组' }), [])
  assert.deepEqual(resolveBadges({ badges: [] }), [])
  const one = resolveBadges({ badges: [{ kind: 'hosted', name: 'X' }] })
  assert.equal(one.length, 1)
  assert.equal(one[0].name, 'X')
})

test('页脚徽章过滤掉缺 kind 的条目', () => {
  const list = resolveBadges({ badges: [{ name: '无 kind' }, null, { kind: 'license', name: 'OK' }] })
  assert.equal(list.length, 1)
  assert.equal(list[0].kind, 'license')
})

test('自有源码不含六禁字面量（注释纪律：正则不剥注释）', () => {
  const files = [
    'content/.vitepress/theme/style.css',
    'content/.vitepress/theme/index.js',
    'content/.vitepress/theme/components/SearchBox.vue',
    'content/.vitepress/marks.mjs',
    'content/.vitepress/site.mjs',
  ]
  for (const file of files) {
    const text = fs.readFileSync(path.join(root, file), 'utf8')
    // 圆角只能是 0；阴影只能是 none；不允许渐变
    for (const m of text.matchAll(/border-radius:\s*([^;!}\s]+)/g)) {
      assert.equal(m[1], '0', file + ' 含非零圆角：' + m[0])
    }
    for (const m of text.matchAll(/box-shadow:\s*([^;!}\s]+)/g)) {
      assert.equal(m[1], 'none', file + ' 含阴影：' + m[0])
    }
    assert.ok(!/linear-gradient/.test(text), file + ' 含渐变')
  }
})

test('徽章图标全部是内联 SVG，不引外部图片', () => {
  assert.ok(MARK_IDS.length > 0)
  for (const id of MARK_IDS) {
    const svg = MARKS[id]
    assert.ok(svg.startsWith('<svg'), id + ' 不是内联 SVG')
    assert.ok(svg.endsWith('</svg>'), id + ' 不是内联 SVG')
    assert.ok(!/<img/i.test(svg), id + ' 含 img 标签')
    // 外链资源指实际会去取的东西（href/src 等），xmlns 命名空间声明不算
    assert.ok(!/(?:href|src)\s*=\s*"https?:\/\//i.test(svg), id + ' 含外链资源')
  }
})
