// 页面工具入口（查看历史 / 新建同类页面）的回归测试：
//   - 地址拼接规则（纯函数）
//   - 主题与配置的接线
//   - 组件不引外部资源、不用 emoji
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildPageTools } from '../scripts/page-tools.mjs'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const theme = fs.readFileSync(path.join(root, 'content/.vitepress/theme/index.js'), 'utf8')
const config = fs.readFileSync(path.join(root, 'content/.vitepress/config.mjs'), 'utf8')

test('地址拼接：历史指向该页的提交记录', () => {
  const tools = buildPageTools({ repo: 'ganmayou2333/wikiloom', branch: 'main', relativePath: 'guide/demo.md' })
  assert.equal(tools.history, 'https://github.com/ganmayou2333/wikiloom/commits/main/content/guide/demo.md')
})

test('地址拼接：新建入口落在当前页所在目录', () => {
  const tools = buildPageTools({ repo: 'ganmayou2333/wikiloom', branch: 'main', relativePath: 'guide/demo.md' })
  assert.equal(tools.create, 'https://github.com/ganmayou2333/wikiloom/new/main/content/guide/%E6%96%B0%E9%A1%B5%E9%9D%A2.md')
})

test('地址拼接：根目录页面落在 content/ 根下', () => {
  const tools = buildPageTools({ repo: 'r/s', branch: 'main', relativePath: 'index.md' })
  assert.equal(tools.create, 'https://github.com/r/s/new/main/content/%E6%96%B0%E9%A1%B5%E9%9D%A2.md')
})

test('信息不全时不产出地址（组件据此不渲染）', () => {
  assert.equal(buildPageTools(), null)
  assert.equal(buildPageTools({}), null)
  assert.equal(buildPageTools({ repo: 'r/s' }), null)
  assert.equal(buildPageTools({ repo: 'r/s', branch: 'main' }), null)
})

test('分支名做转义，含斜杠的分支不会拼出越界地址', () => {
  const tools = buildPageTools({ repo: 'r/s', branch: 'feat/x', relativePath: 'a.md' })
  assert.ok(!tools.history.includes('/feat/x/'), '分支应被转义：' + tools.history)
})

test('主题把页面工具挂到文档页脚区', () => {
  assert.match(theme, /import \{buildPageTools\} from '\.\.\/\.\.\/\.\.\/scripts\/page-tools\.mjs'/)
  assert.match(theme, /'doc-footer-before':\s*\(\)\s*=>\s*h\(PageTools\)/)
  assert.match(theme, /查看此页历史/)
  assert.match(theme, /新建同类页面/)
})

test('配置把仓库与分支交给页面工具', () => {
  assert.match(config, /pageTools:\s*repo\s*\?\s*\{\s*repo,\s*branch:\s*process\.env\.WIKI_BRANCH \|\| 'main'\s*\}\s*:\s*null/)
})

test('页面工具不使用 emoji，也不引外部资源', () => {
  assert.ok(!/\p{Extended_Pictographic}/u.test(theme), '主题里不应有 emoji')
  const svgBlocks = theme.match(/<svg[\s\S]*?<\/svg>/g) || []
  assert.ok(svgBlocks.length >= 2, '页面工具的两个图标都应是内联 SVG')
  for (const svg of svgBlocks) {
    assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(svg), '内联 SVG 不应引用外部资源')
  }
})
