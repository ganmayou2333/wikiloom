// Pure policy: caller must independently verify workflow identity, head SHA and checks.
export function canAutoMerge(config, pr, files) {
  const a = config.automation || {}
  if (a.mode !== 'auto') return '未开启自动合并'
  if (!Array.isArray(a.trustedAuthors) || !a.trustedAuthors.includes(pr.author)) return '作者不在可信名单中'
  if (!Array.isArray(a.allowedPaths) || !a.allowedPaths.length) return '允许路径为空'
  if (!files.length) return '没有文件变更'
  const denied = ['.github/', 'scripts/', 'tests/', 'content/.vitepress/', 'wiki.config.json', 'package.json', 'package-lock.json', ...(a.deniedPaths || [])]
  const match = (file, prefix) => typeof prefix === 'string' && prefix.length > 0 && (prefix.endsWith('/') ? file.startsWith(prefix) : file === prefix)
  for (const f of files) {
    if (!f.filename || f.filename.split('/').some(part => part === '..' || part === '.') || f.filename.startsWith('/')) return '无效路径'
    if (f.filename.split('/').includes('CODEOWNERS') || denied.some(p => match(f.filename,p))) return `禁止自动合并的路径：${f.filename}`
    if (!a.allowedPaths.some(p => match(f.filename,p))) return `不在允许路径：${f.filename}`
    if (!['added','modified'].includes(f.status)) return `删除、重命名或其他变更须人工审核：${f.filename}`
    if (f.filename.startsWith('content/') && !f.filename.startsWith('content/public/') && !f.filename.endsWith('.md')) return `文档目录仅允许 Markdown：${f.filename}`
  }
  return null
}
