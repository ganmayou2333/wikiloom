// 分类页能力的回归测试：
//   - 分类声明的解析（内联标记与 frontmatter）
//   - 分类聚合、分类页与「全部分类」索引页的正文生成
//   - Markdown 插件把声明渲染成可点击的分类链接
//   - 构建期扫描对内容目录的识别
//
// 运行：node --test tests/categories.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import MarkdownIt from 'markdown-it'
import { applyMarkdownPlugins } from '../content/.vitepress/markdown.mjs'
import {
  CATEGORY_INDEX_HREF,
  CATEGORY_INDEX_SLUG,
  categoryHref,
  categorySlug,
  collectCategories,
  frontmatterCategories,
  pageSummary,
  parseCategoryMarkers,
  renderCategoryIndex,
  renderCategoryPage,
  splitFrontmatter,
} from '../scripts/categories.mjs'
import {
  collectSiteCategories,
  pageUrl,
  readFrontmatter,
  scanPages,
} from '../scripts/category-scan.mjs'

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const CONTENT = path.join(ROOT, 'content')

function render(source, env = {}) {
  const md = new MarkdownIt()
  applyMarkdownPlugins(md)
  return md.render(source, env)
}

function tempContent(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-category-'))
  for (const [name, contents] of Object.entries(files)) {
    const file = path.join(dir, 'content', name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, contents, 'utf8')
  }
  return path.join(dir, 'content')
}

test('内联分类标记能识别名称与显示名', () => {
  const found = parseCategoryMarkers('正文 [[分类:入门指南]] 与 [[Category:写作规范|写作与规范]]')
  assert.deepEqual(found, [
    { name: '入门指南', label: '入门指南' },
    { name: '写作规范', label: '写作与规范' },
  ])
})

test('代码块里的分类标记不算声明', () => {
  const found = parseCategoryMarkers('示例：\n\n```md\n[[分类:不该算]]\n```\n\n行内 `[[分类:也不算]]`\n')
  assert.deepEqual(found, [])
})

test('同一个分类只保留一次声明', () => {
  const found = parseCategoryMarkers('[[分类:入门指南]] 之后再说 [[分类:入门指南]]')
  assert.equal(found.length, 1)
})

test('frontmatter 的分类支持字符串、数组与缺省', () => {
  assert.deepEqual(frontmatterCategories({ categories: '入门指南' }), [{ name: '入门指南', label: '入门指南' }])
  assert.deepEqual(frontmatterCategories({ categories: ['A', 'B'] }), [
    { name: 'A', label: 'A' },
    { name: 'B', label: 'B' },
  ])
  assert.deepEqual(frontmatterCategories({ category: '单数' }), [{ name: '单数', label: '单数' }])
  assert.deepEqual(frontmatterCategories({}), [])
  assert.deepEqual(frontmatterCategories(null), [])
})

test('分类 slug 保留中文并把空白折叠成短横线', () => {
  assert.equal(categorySlug('入门指南'), '入门指南')
  assert.equal(categorySlug('Web 开发'), 'Web-开发')
  assert.equal(categorySlug('  多个   空白  '), '多个-空白')
  assert.equal(categorySlug('a/b:c'), 'a-b-c')
})

test('分类页地址与索引页地址固定', () => {
  assert.equal(categoryHref('入门指南'), '/category/入门指南')
  assert.equal(categoryHref('Web 开发'), '/category/Web-开发')
  assert.equal(CATEGORY_INDEX_HREF, '/category/' + CATEGORY_INDEX_SLUG)
})

test('frontmatter 区块切分与站点渲染的分隔符规则一致', () => {
  const withFm = splitFrontmatter('---\ntitle: A\n---\n\n正文\n')
  assert.equal(withFm.block.trim(), 'title: A')
  assert.equal(withFm.body.trim(), '正文')
  assert.equal(splitFrontmatter('# 没有 frontmatter\n').block, null)
  assert.equal(splitFrontmatter('----\n不是分隔符\n----\n').block, null)
})

test('frontmatter 用 YAML 解析出分类声明', () => {
  const fm = readFrontmatter('---\ncategories:\n  - 入门指南\n  - 写作规范\n---\n\n正文\n', 'sample.md')
  assert.deepEqual(fm.categories, ['入门指南', '写作规范'])
  assert.deepEqual(readFrontmatter('# 无 frontmatter\n', 'sample.md'), {})
})

test('分类聚合给出条目、条目数与 slug', () => {
  const pages = [
    { title: '甲', url: '/a', summary: '', categories: [{ name: '入门', label: '入门' }] },
    { title: '乙', url: '/b', summary: '', categories: [{ name: '入门', label: '入门' }] },
    { title: '丙', url: '/c', summary: '', categories: [{ name: '另一类', label: '另一类' }] },
  ]
  const categories = collectCategories(pages)
  assert.equal(categories.length, 2)
  const first = categories.find((c) => c.name === '入门')
  assert.equal(first.pages.length, 2)
  assert.equal(first.slug, '入门')
  assert.equal(first.href, '/category/入门')
})

test('分类 slug 冲突时另行编号，且不占用索引页 slug', () => {
  const pages = [
    { title: '甲', url: '/a', summary: '', categories: [{ name: 'index', label: 'index' }] },
    { title: '乙', url: '/b', summary: '', categories: [{ name: '入门 指南', label: '入门 指南' }] },
    { title: '丙', url: '/c', summary: '', categories: [{ name: '入门-指南', label: '入门-指南' }] },
  ]
  const categories = collectCategories(pages)
  const slugs = categories.map((c) => c.slug).sort()
  assert.deepEqual(slugs, ['index-2', '入门-指南', '入门-指南-2'])
  assert.ok(!slugs.includes(CATEGORY_INDEX_SLUG))
})

test('分类页正文只有一个一级标题，条目数与条目一致', () => {
  const category = {
    name: '入门',
    label: '入门',
    slug: '入门',
    href: '/category/入门',
    pages: [
      { title: '甲', url: '/a', summary: '甲的摘要' },
      { title: '乙', url: '/b', summary: '' },
    ],
  }
  const body = renderCategoryPage(category)
  assert.equal(body.match(/^# /gm).length, 1)
  assert.match(body, /^# 分类：入门$/m)
  assert.match(body, /共 2 个页面收录在此分类下/)
  assert.match(body, /^- \[甲\]\(\/a\) —— 甲的摘要$/m)
  assert.match(body, /^- \[乙\]\(\/b\)$/m)
  assert.match(body, /\[返回全部分类\]\(\/category\/index\)/)
})

test('全部分类索引页输出 bento 矩阵，每格含类名与条目数', () => {
  const categories = [
    { name: '入门', label: '入门', slug: '入门', href: '/category/入门', pages: [{ title: '甲', url: '/a', summary: '' }] },
    { name: '另一', label: '另一', slug: '另一', href: '/category/另一', pages: [] },
  ]
  const body = renderCategoryIndex(categories)
  assert.equal(body.match(/^# /gm).length, 1)
  assert.match(body, /^# 全部分类$/m)
  assert.match(body, /共 2 个分类/)
  assert.match(body, /<div class="wiki-catmatrix">/)
  assert.match(body, /<a class="wiki-catmatrix-cell[^"]*" href="\/category\/入门">/)
  assert.match(body, /<span class="wiki-catmatrix-name">入门<\/span>/)
  assert.match(body, /<span class="wiki-catmatrix-count">1<\/span>/)
  assert.match(body, /<span class="wiki-catmatrix-name">另一<\/span>/)
  assert.match(body, /<span class="wiki-catmatrix-count">0<\/span>/)
})

test('没有分类时索引页给出提示而不是空白', () => {
  const body = renderCategoryIndex([])
  assert.match(body, /还没有任何分类/)
  assert.equal(body.match(/^# /gm).length, 1)
})

test('页面摘要取标题后的第一个自然段', () => {
  assert.equal(pageSummary('# 标题\n\n这是**摘要**。\n\n第二段。\n'), '这是摘要。')
  assert.equal(pageSummary('# 标题\n\n- 列表项\n\n正文摘要\n'), '正文摘要')
})

test('内联分类标记渲染成可点击的分类链接', () => {
  const html = render('正文 [[分类:入门指南]] 与 [[Category:写作规范|写作与规范]]\n')
  assert.match(html, /<a href="\/category\/入门指南" class="wiki-category">入门指南<\/a>/)
  assert.match(html, /<a href="\/category\/写作规范" class="wiki-category">写作与规范<\/a>/)
  assert.doesNotMatch(html, /\[\[/)
})

test('代码块里的分类标记不渲染成链接', () => {
  const html = render('```md\n[[分类:不该算]]\n```\n')
  assert.doesNotMatch(html, /wiki-category/)
  assert.match(html, /\[\[分类:不该算\]\]/)
})

test('frontmatter 声明的分类在页面底部列出', () => {
  const html = render('# 标题\n\n正文\n', { frontmatter: { categories: ['入门指南'] } })
  assert.match(html, /wiki-category-footer/)
  assert.match(html, /<a href="\/category\/入门指南" class="wiki-category">入门指南<\/a>/)
})

test('没有分类声明的页面不出现分类栏', () => {
  const html = render('# 标题\n\n正文\n', { frontmatter: {} })
  assert.doesNotMatch(html, /wiki-category-footer/)
})

test('页面地址与 VitePress 的链接规则一致', () => {
  assert.equal(pageUrl('guide/demo.md'), '/guide/demo')
  assert.equal(pageUrl('index.md'), '/')
  assert.equal(pageUrl('guide/index.md'), '/guide/')
})

test('扫描内容目录能识别内联与 frontmatter 两种声明', () => {
  const dir = tempContent({
    'index.md': '# 首页\n\n正文\n',
    'guide/demo.md': '# 示例\n\n[[分类:入门指南]]\n',
    'guide/other.md': '---\ncategories:\n  - 入门指南\n---\n\n# 其他\n\n正文\n',
    'public/assets/a.svg': '<svg/>',
    'category/[category].md': '<!--@content-->\n',
  })
  const pages = scanPages(dir)
  const demo = pages.find((p) => p.url === '/guide/demo')
  const other = pages.find((p) => p.url === '/guide/other')
  assert.equal(demo.categories[0].name, '入门指南')
  assert.equal(other.categories[0].name, '入门指南')
  assert.ok(!pages.some((p) => p.url.includes('category')))
  const categories = collectSiteCategories(dir)
  assert.equal(categories.length, 1)
  assert.equal(categories[0].pages.length, 2)
})

test('站点自身的分类与条目数由内容实测得出', () => {
  const pages = scanPages(CONTENT)
  const categories = collectSiteCategories(CONTENT)
  assert.ok(categories.length > 0, '站点应有分类')
  for (const category of categories) {
    const declared = pages.filter((p) => p.categories.some((c) => c.name === category.name))
    assert.equal(category.pages.length, declared.length, category.name + ' 的条目数应与声明数一致')
    const body = renderCategoryPage(category)
    assert.equal((body.match(/^- \[/gm) || []).length, category.pages.length)
  }
})
