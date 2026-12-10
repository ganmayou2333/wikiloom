import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const css = fs.readFileSync(path.join(root, 'content/.vitepress/theme/style.css'), 'utf8')
const at = css.indexOf('@media print')
const print = at === -1 ? '' : css.slice(at)

test('主题样式带打印版式（MASTER.md §8）', () => {
  assert.ok(at !== -1, '缺少 @media print 规则')
})

test('打印时隐藏壳层交互，但保留正文与页脚署名', () => {
  for (const selector of ['.VPNavBar', '.VPSidebar', '.VPNavBarSearch', '.VPNavBarAppearance', '.VPDocFooter']) {
    assert.ok(print.includes(selector), '打印规则里没有隐藏 ' + selector)
  }
  assert.ok(!print.includes('.wiki-credit'), '页脚署名不应在打印时隐藏')
})

test('打印时目录展开为静态列表', () => {
  assert.ok(print.includes('.VPDocAsideOutline'), '打印规则没有处理页内目录')
  assert.ok(/position:\s*static\s*!important/.test(print), '打印时目录应脱离浮动定位')
  assert.ok(/max-height:\s*none\s*!important/.test(print), '打印时目录不应被高度裁剪')
  assert.ok(/overflow:\s*visible\s*!important/.test(print), '打印时目录不应被溢出裁剪')
})

test('打印时表格去粘性表头、保留实线边框', () => {
  const table = print.slice(print.indexOf('.vp-doc th'))
  assert.ok(table !== '', '打印规则没有处理表格')
  assert.ok(/position:\s*static\s*!important/.test(table), '表头不应吸顶')
  assert.ok(/border:\s*1px solid/.test(table), '表格应保留实线边框')
})

test('打印时深色底块改浅底加细边框', () => {
  assert.ok(print.includes('background: #f6f8fa'), '代码块与提示块应改浅底')
  assert.ok(print.includes('border: 1px solid #d0d7de'), '代码块应加细边框')
  assert.ok(print.includes('--vp-c-bg: #ffffff'), '打印时深色主题应转浅色底')
})

test('打印规则不引入外部资源（MASTER.md 六禁第 5、6 条）', () => {
  assert.ok(!/https?:\/\//.test(print), '打印规则不得引用外部资源')
})
