import test from 'node:test'
import assert from 'node:assert/strict'
import MarkdownIt from 'markdown-it'
import { applyMarkdownPlugins } from '../content/.vitepress/markdown.mjs'

function render(source) {
  const md = new MarkdownIt()
  applyMarkdownPlugins(md)
  return md.render(source)
}

test('任务列表必须渲染成复选框而不是原始文本', () => {
  const html = render('- [x] 已完成\n- [ ] 未完成\n')
  assert.match(html, /type="checkbox"/)
  assert.doesNotMatch(html, /\[x\]/)
  assert.doesNotMatch(html, /\[ \]/)
})

test('未勾选与已勾选要能区分', () => {
  const html = render('- [x] 已完成\n- [ ] 未完成\n')
  assert.match(html, /checked/)
})

test('普通列表不受影响', () => {
  const html = render('- 普通条目\n')
  assert.doesNotMatch(html, /type="checkbox"/)
})
