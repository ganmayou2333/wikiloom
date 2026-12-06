// 构建期生成站内检索索引。
//
// 产物（都在 content/public/search/ 下，随站点一起发布）：
//   light.json          轻量索引：每页的标题、摘要与所属分类，打开搜索即可即时过滤
//   <类目 slug>.json    全文分片：按类目切分的正文，命中不足时按片懒加载
//   report.json         分片清单与体积报告，数字全部实测，不手写
//
// 体积预算（MASTER.md §7.2）：轻量索引 ≤ 2.5MB、单片 ≤ 1MB、总量 ≤ 40MB。
// 超预算直接失败：检索规模超标是设计问题，不能靠手写数字绕过。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import MarkdownIt from 'markdown-it'
import { listMarkdownFiles, pageUrl, readFrontmatter, resolveContentDir } from './category-scan.mjs'
import { firstHeading } from './markdown-utils.mjs'
import { categorySlug, frontmatterCategories, pageSummary, parseCategoryMarkers, splitFrontmatter } from './categories.mjs'

// 体积预算（字节）
export const BUDGETS = {
  light: 2.5 * 1024 * 1024,
  shard: 1 * 1024 * 1024,
  total: 40 * 1024 * 1024,
}

// 未归类页面的分片
const UNCATEGORIZED = { slug: 'uncategorized', label: '未分类' }

const markdown = new MarkdownIt()

// 页面正文按二、三级标题切段：检索命中的是「页面 + 小节」，
// 结果里能直接看出命中在哪一节。
export function extractSections(source) {
  const {body} = splitFrontmatter(source)
  const tokens = markdown.parse(body, {})
  const sections = []
  let current = {heading: '', parts: []}
  const flush = () => {
    const text = current.parts.join(' ').replace(/\s+/g, ' ').trim()
    if (text || current.heading) sections.push({heading: current.heading, text})
    current = {heading: '', parts: []}
  }
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token.type === 'heading_open') {
      const level = Number(token.tag.slice(1))
      const inline = tokens[i + 1]
      const heading = inline && inline.type === 'inline' ? inline.content.trim() : ''
      i += 2
      // 一级标题就是页面标题，已单独取走，不作为分节依据
      if (level === 1) continue
      flush()
      current.heading = heading
      continue
    }
    if (token.type === 'inline') {
      // 取 inline 的子 token 而不是 content：content 是原文，会把
      // 「[投稿指南](./contributing)」「`code`」这类 Markdown 语法带进摘要。
      const parts = []
      for (const child of token.children || []) {
        if (child.type === 'text' || child.type === 'code_inline') parts.push(child.content)
        else if (child.type === 'softbreak' || child.type === 'hardbreak') parts.push(' ')
      }
      let text = parts.join('').trim()
      // 任务列表标记是写作符号，不属于正文
      text = text.replace(/^\[[ xX]\]\s*/, '')
      if (text) current.parts.push(text)
      continue
    }
    if (token.type === 'fence' || token.type === 'code_block') {
      current.parts.push(token.content)
    }
  }
  flush()
  return sections
}

// 扫描站点页面，产出轻量条目与分片条目
export function collectSearchData(contentDir = resolveContentDir()) {
  const files = listMarkdownFiles(contentDir).sort()
  const pages = []
  const shards = new Map()
  const addShard = (slug, label) => {
    if (!shards.has(slug)) shards.set(slug, {slug, label, entries: []})
    return shards.get(slug)
  }
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8')
    const relativePath = path.relative(contentDir, file).split(path.sep).join('/')
    const frontmatter = readFrontmatter(source, relativePath)
    const title = firstHeading(source, path.basename(file, '.md'))
    const url = pageUrl(relativePath)
    const categories = [...parseCategoryMarkers(source), ...frontmatterCategories(frontmatter)]
    const labels = categories.length ? categories.map((item) => item.label) : [UNCATEGORIZED.label]
    pages.push({title, url, summary: pageSummary(source), categories: labels})
    const sections = extractSections(source)
    for (const category of categories.length ? categories : [{name: UNCATEGORIZED.label, label: UNCATEGORIZED.label}]) {
      const slug = categorySlug(category.name) || UNCATEGORIZED.slug
      const shard = addShard(slug === 'index' ? slug + '-category' : slug, category.label)
      for (const section of sections) {
        shard.entries.push({t: title, u: url, h: section.heading, x: section.text})
      }
    }
  }
  return {pages, shards: [...shards.values()]}
}

// 写出索引产物；返回体积报告
export function writeSearchIndex(data, outputDir) {
  fs.mkdirSync(outputDir, {recursive: true})
  // 清掉上一轮的旧分片：分类改名或删除后不该留下没人引用的文件
  for (const name of fs.readdirSync(outputDir)) {
    if (name.endsWith('.json')) fs.unlinkSync(path.join(outputDir, name))
  }
  const manifest = []
  for (const shard of data.shards) {
    const file = shard.slug + '.json'
    fs.writeFileSync(path.join(outputDir, file), JSON.stringify(shard.entries), 'utf8')
    manifest.push({
      slug: shard.slug,
      label: shard.label,
      file,
      entries: shard.entries.length,
      bytes: fs.statSync(path.join(outputDir, file)).size,
    })
  }
  const light = {
    pages: data.pages.map((page) => ({t: page.title, u: page.url, s: page.summary, c: page.categories})),
    shards: manifest.map((item) => ({slug: item.slug, label: item.label, file: item.file, count: item.entries})),
  }
  const lightFile = path.join(outputDir, 'light.json')
  fs.writeFileSync(lightFile, JSON.stringify(light), 'utf8')
  const lightBytes = fs.statSync(lightFile).size
  const totalBytes = lightBytes + manifest.reduce((sum, item) => sum + item.bytes, 0)
  const report = {
    pages: data.pages.length,
    lightBytes,
    totalBytes,
    shards: manifest,
    budgets: BUDGETS,
  }
  fs.writeFileSync(path.join(outputDir, 'report.json'), JSON.stringify(report, null, 2), 'utf8')
  return report
}

// 预算检查：超限即失败
export function checkBudgets(report) {
  const errors = []
  if (report.lightBytes > BUDGETS.light) {
    errors.push('轻量索引 ' + report.lightBytes + ' 字节，超过 ' + BUDGETS.light + ' 字节上限')
  }
  for (const shard of report.shards) {
    if (shard.bytes > BUDGETS.shard) {
      errors.push('分片 ' + shard.file + ' 为 ' + shard.bytes + ' 字节，超过 ' + BUDGETS.shard + ' 字节上限')
    }
  }
  if (report.totalBytes > BUDGETS.total) {
    errors.push('检索索引总量 ' + report.totalBytes + ' 字节，超过 ' + BUDGETS.total + ' 字节上限')
  }
  return errors
}

// 命令行入口：npm run search:build
export function buildSearchIndex(contentDir = resolveContentDir(), outputDir = path.join(contentDir, 'public', 'search')) {
  const data = collectSearchData(contentDir)
  const report = writeSearchIndex(data, outputDir)
  const errors = checkBudgets(report)
  if (errors.length) {
    console.error('检索索引超出体积预算：\n' + errors.join('\n'))
    return {ok: false, report, errors}
  }
  console.log('检索索引已生成：' + report.pages + ' 个页面，' + report.shards.length + ' 个分片，轻量索引 ' +
    Math.round(report.lightBytes / 1024) + 'KB，总量 ' + Math.round(report.totalBytes / 1024) + 'KB')
  for (const shard of report.shards) {
    console.log('  ' + shard.file + '：' + shard.entries + ' 条，' + Math.round(shard.bytes / 1024) + 'KB')
  }
  return {ok: true, report, errors: []}
}

// 直接执行时生成索引；被测试导入时不自动跑。
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = buildSearchIndex()
  if (!result.ok) process.exitCode = 1
}
