import fs from 'node:fs'
import path from 'node:path'
import MarkdownIt from 'markdown-it'
const markdown = new MarkdownIt()
import settings from '../wiki.config.json' with {type:'json'}
const errors = []
const warnings = []
const external = new Set()
function walk(dir) { return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e => e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(dir,e.name)) : [path.join(dir,e.name)]) }
for (const file of walk('content')) {
  if (file.endsWith('.md')) {
    const text = fs.readFileSync(file,'utf8')
    if (!markdown.parse(text, {}).some(token => token.type === 'heading_open' && token.tag === 'h1')) errors.push(`${file}: 请添加一个一级标题（# 标题）`)
    for (const match of text.matchAll(/!?\[[^\]]*\]\(([^\s)]+)(?:\s+[^)]*)?\)/g)) {
      const target = match[1].replace(/^<|>$/g,'')
      if (/^https?:\/\//i.test(target)) { external.add(target); continue }
      if (match[0].startsWith('!') && !target.startsWith('#') && !/^(data:|mailto:)/.test(target)) {
        const clean = decodeURIComponent(target.split(/[?#]/)[0])
        const resolved = clean.startsWith('/') ? path.join('content','public',clean.slice(1)) : path.resolve(path.dirname(file), clean)
        if (!fs.existsSync(resolved)) errors.push(`${file}: 图片不存在：${target}`)
      }
    }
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
