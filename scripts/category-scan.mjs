// 构建期扫描 content/ 下的页面，收集分类声明。
//
// 分类页的条目、条目数与分类数都在这里实测得出：扫到什么就写什么，
// 页面上的计数不做任何手工填写。
//
// 这里刻意不碰 VitePress 的 Markdown 实例：那个实例是全站共享的，
// 站点自己的 Markdown 插件由构建流程创建，扫描器改用 js-yaml 单独解析
// frontmatter，两边互不干扰。
import fs from 'node:fs'
import path from 'node:path'
import { load as loadYaml } from 'js-yaml'
import { firstHeading } from './markdown-utils.mjs'
import {
  collectCategories,
  frontmatterCategories,
  pageSummary,
  parseCategoryMarkers,
  splitFrontmatter,
} from './categories.mjs'

// 内容根目录下不参与分类统计的目录：附件目录与分类页自身
const SKIP_DIRS = new Set(['public', 'category'])

// 站点内容目录：优先用构建期解析出的配置，否则退回当前目录下的 content/
export function resolveContentDir() {
  const config = global.VITEPRESS_CONFIG
  if (config && config.srcDir) return config.srcDir
  return path.resolve(process.cwd(), 'content')
}

// 列出内容目录下的 Markdown 文件
export function listMarkdownFiles(dir, base = dir, out = []) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (base === dir && SKIP_DIRS.has(entry.name)) continue
      listMarkdownFiles(full, base, out)
    } else if (entry.name.endsWith('.md')) {
      out.push(full)
    }
  }
  return out
}

// 页面地址：与 VitePress 的链接规则一致（index.md 映射到所在目录）
export function pageUrl(relativePath) {
  return '/' + relativePath.replace(/\.md$/, '').replace(/(^|\/)index$/, '$1')
}

// 读取 frontmatter：YAML 用 js-yaml 解析，与站点渲染时 gray-matter 底层同一套语义
export function readFrontmatter(source, file = '') {
  const {block} = splitFrontmatter(source)
  if (block === null) return {}
  let data
  try {
    data = loadYaml(block)
  } catch (error) {
    throw new Error((file || 'frontmatter') + ' 解析失败：' + error.message)
  }
  return data && typeof data === 'object' ? data : {}
}

// 扫描站点页面，返回带分类声明的页面清单
export function scanPages(contentDir = resolveContentDir()) {
  const files = listMarkdownFiles(contentDir).sort()
  const pages = []
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8')
    const relativePath = path.relative(contentDir, file).split(path.sep).join('/')
    const frontmatter = readFrontmatter(source, relativePath)
    pages.push({
      title: firstHeading(source, path.basename(file, '.md')),
      url: pageUrl(relativePath),
      summary: pageSummary(source),
      categories: [...parseCategoryMarkers(source), ...frontmatterCategories(frontmatter)],
    })
  }
  return pages
}

// 站点分类总表：分类及其条目
export function collectSiteCategories(contentDir = resolveContentDir()) {
  return collectCategories(scanPages(contentDir))
}
