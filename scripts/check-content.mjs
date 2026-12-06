import fs from 'node:fs'
import path from 'node:path'
import {countH1} from './markdown-utils.mjs'
import settings from '../wiki.config.json' with {type:'json'}
const errors = []
const warnings = []
const external = new Set()
// 动态路由模块：构建期由 VitePress 加载，不是附件
const routeModule = file => /\.paths\.(mjs|js|ts|mts)$/.test(file)
// 动态路由模板：正文由 paths 模块在构建期注入，标题也由注入内容给出
const routeTemplate = text => text.includes('<!--@content-->')
// 检索索引：构建期由 scripts/build-search-index.mjs 生成，不是附件
const generatedSearch = file => file.startsWith(path.join('content', 'public', 'search') + path.sep)
function walk(dir) { return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e => e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(dir,e.name)) : [path.join(dir,e.name)]) }
for (const file of walk('content')) {
  if (file.endsWith('.md')) {
    const text = fs.readFileSync(file,'utf8')
    const h1 = countH1(text)
    if (routeTemplate(text)) {
      if (h1 > 0) errors.push(`${file}: 动态路由模板不要写一级标题（标题由构建期生成内容给出）`)
    } else {
      if (h1 === 0) errors.push(`${file}: 请添加一个一级标题（# 标题）`)
      if (h1 > 1) errors.push(`${file}: 只能有一个一级标题，当前有 ${h1} 个`)
    }
    for (const match of text.matchAll(/!?\[[^\]]*\]\(([^\s)]+)(?:\s+[^)]*)?\)/g)) {
      const target = match[1].replace(/^<|>$/g,'')
      if (/^https?:\/\//i.test(target)) { external.add(target); continue }
      if (match[0].startsWith('!') && !target.startsWith('#') && !/^(data:|mailto:)/.test(target)) {
        const clean = decodeURIComponent(target.split(/[?#]/)[0])
        const resolved = clean.startsWith('/') ? path.join('content','public',clean.slice(1)) : path.resolve(path.dirname(file), clean)
        if (!fs.existsSync(resolved)) errors.push(`${file}: 图片不存在：${target}`)
      }
    }
  } else if (routeModule(file)) {
    // 构建期模块，不是附件
  } else if (generatedSearch(file)) {
    // 构建期生成的检索索引，不是附件
  } else if (file.startsWith(path.join('content','public') + path.sep)) {
    const ext=path.extname(file).toLowerCase()
    if (!settings.attachments.allowedExtensions.includes(ext)) errors.push(`${file}: 不允许的附件类型 ${ext}`)
    if (fs.statSync(file).size > settings.attachments.maxBytes) errors.push(`${file}: 超过附件大小限制 ${settings.attachments.maxBytes} 字节`)
  } else { errors.push(`${file}: 附件请放入 content/public/`) }
}
await Promise.all([...external].map(async url => {
  try { const response = await fetch(url, {method:'HEAD', redirect:'follow', signal:AbortSignal.timeout(3000)}); if (!response.ok) warnings.push(`${url}: HTTP ${response.status}`) }
  catch { warnings.push(`${url}: 无法访问或超时`) }
}))
if (warnings.length) console.warn('外部链接警告（不阻止构建）:\n' + warnings.join('\n'))
if (errors.length) { console.error(errors.join('\n')); process.exitCode=1 } else console.log('内容标题和附件检查通过。')
