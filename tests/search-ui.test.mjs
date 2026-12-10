import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import settings from '../wiki.config.json' with { type: 'json' }

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const component = fs.readFileSync(path.join(root, 'content/.vitepress/theme/components/SearchBox.vue'), 'utf8')
const theme = fs.readFileSync(path.join(root, 'content/.vitepress/theme/index.js'), 'utf8')
const config = fs.readFileSync(path.join(root, 'content/.vitepress/config.mjs'), 'utf8')

test('搜索框实现 combobox 契约', () => {
  assert.ok(component.includes('role="combobox"'))
  assert.ok(component.includes('aria-controls="wiki-search-results"'))
  assert.ok(component.includes('aria-autocomplete="list"'))
  assert.ok(component.includes('aria-expanded'))
  assert.ok(component.includes('aria-label="搜索知识库"'))
  assert.ok(component.includes('aria-activedescendant'))
})

test('结果区是 listbox，选项带选中态', () => {
  assert.ok(component.includes('role="listbox"'))
  assert.ok(component.includes('role="option"'))
  assert.ok(component.includes('aria-selected'))
  // 结果区的 id 由常量绑定，aria-controls 与它必须指向同一个值
  assert.ok(component.includes("const LIST_ID = 'wiki-search-results'"))
  assert.ok(component.includes(':id="LIST_ID"'))
  assert.ok(component.includes('aria-controls="wiki-search-results"'))
})

test('结果计数以 aria-live 播报', () => {
  assert.ok(component.includes('aria-live="polite"'))
  assert.ok(component.includes('已检索'))
})

test('键盘可完成选择与关闭', () => {
  for (const key of ['ArrowDown', 'ArrowUp', 'Enter', 'Escape']) {
    assert.ok(component.includes(key), '缺少键盘处理：' + key)
  }
  assert.ok(component.includes("event.key.toLowerCase() === 'k'"), '缺少 Ctrl/Cmd+K 快捷键')
})

test('焦点态可见', () => {
  assert.ok(/focus-visible[^{]*\{[^}]*outline:\s*2px solid/.test(component), '缺少 2px 实线焦点环')
})

test('移动端输入框不小于 44px', () => {
  const mobile = component.slice(component.indexOf('@media (max-width: 767px)'))
  assert.ok(/height:\s*44px/.test(mobile), '移动端输入框高度应至少 44px')
})

test('搜索区不用 emoji 当图标', () => {
  assert.ok(!/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u.test(component))
})

test('搜索区遵守六禁：无圆角、阴影、渐变与外链资源', () => {
  for (const m of component.matchAll(/border-radius:\s*([^;!}\s]+)/g)) {
    assert.equal(m[1], '0', '含非零圆角：' + m[0])
  }
  for (const m of component.matchAll(/box-shadow:\s*([^;!}\s]+)/g)) {
    assert.equal(m[1], 'none', '含阴影：' + m[0])
  }
  assert.ok(!/linear-gradient|radial-gradient/.test(component))
  assert.ok(!/https?:\/\//.test(component), '搜索区不得引用外部资源')
  assert.ok(!/<img/i.test(component), '图标应用内联 SVG，不用 img')
})

test('动效尊重 prefers-reduced-motion', () => {
  assert.ok(component.includes('prefers-reduced-motion: no-preference'))
})

test('主题挂上了自研搜索，并停用了内置本地搜索', () => {
  assert.ok(theme.includes("import SearchBox from './components/SearchBox.vue'"))
  assert.ok(theme.includes("'nav-bar-content-after'"))
  assert.ok(!config.includes("provider:'local'"), 'VitePress 内置本地搜索应停用')
  assert.ok(!config.includes('provider: \'local\''), 'VitePress 内置本地搜索应停用')
})

test('检索参数来自站点配置', () => {
  assert.ok(settings.search, 'wiki.config.json 缺少 search 配置')
  assert.equal(settings.search.buttonText, '搜索')
  assert.ok(settings.search.maxResults > 0)
  assert.ok(component.includes('settings.search'))
})

test('索引产物由构建脚本生成，不进版本库', () => {
  const ignore = fs.readFileSync(path.join(root, '.gitignore'), 'utf8')
  assert.ok(ignore.includes('content/public/search/'))
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  assert.ok(pkg.scripts.build.includes('build-search-index.mjs'))
  assert.ok(pkg.scripts.check.includes('build-search-index.mjs'))
  assert.ok(pkg.scripts.dev.includes('build-search-index.mjs'))
})
