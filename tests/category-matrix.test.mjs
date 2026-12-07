// 分类矩阵（MASTER.md §4.4）的回归测试：
//   - 主格的判定规则（条目最多优先，并列按 slug 序）
//   - 矩阵样式的形状：切角描边、悬停高光、等宽数字、窄屏单列
//   - 六禁：矩阵样式里没有圆角、阴影与渐变
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderCategoryIndex } from '../scripts/categories.mjs'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const css = fs.readFileSync(path.join(root, 'content/.vitepress/theme/style.css'), 'utf8')
const matrix = css.slice(css.indexOf('.wiki-catmatrix {'))

test('主格取条目最多的分类', () => {
  const categories = [
    { name: '甲类', label: '甲类', slug: '甲类', href: '/category/甲类', pages: [{ title: '1' }] },
    { name: '乙类', label: '乙类', slug: '乙类', href: '/category/乙类', pages: [{ title: '1' }, { title: '2' }] },
    { name: '丙类', label: '丙类', slug: '丙类', href: '/category/丙类', pages: [{ title: '1' }] },
  ]
  const body = renderCategoryIndex(categories)
  const major = body.match(/<a class="wiki-catmatrix-cell is-major" href="([^"]+)"/)
  assert.ok(major, '矩阵里应有主格')
  assert.equal(major[1], '/category/乙类')
  assert.equal((body.match(/is-major/g) || []).length, 1, '主格只能有一个')
})

test('条目数并列时按 slug 序取第一个，规则固定不手挑', () => {
  const categories = [
    { name: '乙类', label: '乙类', slug: '乙类', href: '/category/乙类', pages: [{ title: '1' }] },
    { name: '甲类', label: '甲类', slug: '甲类', href: '/category/甲类', pages: [{ title: '1' }] },
  ]
  const body = renderCategoryIndex(categories)
  const major = body.match(/<a class="wiki-catmatrix-cell is-major" href="([^"]+)"/)
  assert.ok(major)
  assert.equal(major[1], '/category/甲类')
})

test('分类名里的特殊字符被转义，不会破坏 HTML', () => {
  const categories = [{ name: 'a<b', label: 'a<b & "c"', slug: 'ab', href: '/category/ab', pages: [] }]
  const body = renderCategoryIndex(categories)
  assert.ok(!/<span class="wiki-catmatrix-name">a<b/.test(body))
  assert.match(body, /&lt;b/)
})

test('矩阵是 bento 栅格：主类占大格、其余均分', () => {
  assert.ok(matrix !== '', '主题样式里没有 .wiki-catmatrix')
  assert.match(matrix, /display:\s*grid/)
  assert.match(matrix, /grid-template-columns:\s*repeat\(auto-fill/)
  assert.match(matrix, /\.is-major\s*\{[\s\S]*?grid-column:\s*span 2/)
  assert.match(matrix, /\.is-major\s*\{[\s\S]*?grid-row:\s*span 2/)
})

test('每格显示类名与条目数，条目数用等宽数字', () => {
  assert.match(matrix, /\.wiki-catmatrix-name/)
  assert.match(matrix, /\.wiki-catmatrix-count/)
  assert.match(matrix, /font-variant-numeric:\s*tabular-nums/)
  assert.match(matrix, /font-family:\s*var\(--vp-font-family-mono\)/)
})

test('矩阵卡片切角描边、悬停描边高光并只上移 2px', () => {
  assert.match(matrix, /clip-path:\s*polygon/)
  assert.match(matrix, /border:\s*1px solid var\(--vp-c-divider\)/)
  assert.match(matrix, /\.wiki-catmatrix-cell:hover\s*\{[\s\S]*?border-color:\s*var\(--vp-c-brand-1\)/)
  const motion = matrix.slice(matrix.indexOf('prefers-reduced-motion'))
  assert.match(motion, /transform:\s*translateY\(-2px\)/)
})

test('矩阵样式遵守六禁：没有圆角、阴影与渐变', () => {
  assert.ok(!/border-radius:\s*(?!0)/.test(matrix), '矩阵里不得有非零圆角')
  assert.ok(!/box-shadow/.test(matrix), '矩阵里不得有阴影')
  assert.ok(!/gradient/.test(matrix), '矩阵里不得有渐变')
})

test('窄屏降级为单列', () => {
  assert.match(matrix, /@media \(max-width: 640px\)[\s\S]*?grid-template-columns:\s*1fr/)
})
