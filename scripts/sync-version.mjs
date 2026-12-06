// 把 package.json 的版本号同步到站点使用的版本模块与 README 的版本标注，
// 避免多处手写版本号互相漂移。
// 版本模块会被打进客户端产物，因此只包含版本号本身，不引入 package.json 的其他字段。
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))

const target = path.join(root, 'content', '.vitepress', 'version.mjs')
const content = `// 由 scripts/sync-version.mjs 生成，请勿手工修改。\nexport const version = '${pkg.version}'\nexport const versionLabel = 'v${pkg.version}'\n`

const existing = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : ''
if (existing !== content) {
  fs.writeFileSync(target, content, 'utf8')
  console.log(`已同步版本号：v${pkg.version}`)
} else {
  console.log(`版本号已是 v${pkg.version}`)
}

// README 的「当前版本」此前手写，改版本号时容易漏改。此处按固定句式改写，
// 句式本身不存在则报错，避免悄悄漏同步。
const readmePath = path.join(root, 'README.md')
const readme = fs.readFileSync(readmePath, 'utf8')
const pattern = /当前版本：\*\*V\d+\.\d+\.\d+\*\*/
if (!pattern.test(readme)) throw new Error('README 里找不到「当前版本：V*x.y.z**」标注，无法同步')
const updated = readme.replace(pattern, `当前版本：**V${pkg.version}**`)
if (updated !== readme) {
  fs.writeFileSync(readmePath, updated, 'utf8')
  console.log(`已同步 README 版本号：V${pkg.version}`)
}
