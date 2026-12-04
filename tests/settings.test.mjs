import test from 'node:test'
import assert from 'node:assert/strict'
import { accentColor, siteHead, resolveCredit, versionLabel, generator } from '../content/.vitepress/site.mjs'
import settings from '../wiki.config.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }

test('theme-color 元标签跟随 accentColor 配置，而不是写死的颜色', () => {
  assert.match(accentColor, /^#[0-9a-f]{6}$/i)
  assert.equal(accentColor, settings.accentColor)
  assert.deepEqual(siteHead[0], ['meta', { name: 'theme-color', content: accentColor }])
})

test('application-name 元标签对外声明框架与版本号', () => {
  assert.equal(versionLabel, `v${pkg.version}`)
  assert.equal(generator, `github-wiki-template v${pkg.version}`)
  assert.deepEqual(siteHead[1], ['meta', { name: 'application-name', content: generator }])
})

test('页脚署名附带当前版本号', () => {
  assert.equal(resolveCredit({ showCredit: true, footer: '署名' }), `署名 · v${pkg.version}`)
  assert.equal(resolveCredit({ showCredit: false, footer: '署名' }), null)
  assert.equal(resolveCredit({ showCredit: true, footer: '' }), null)
  assert.equal(resolveCredit(null), null)
})
