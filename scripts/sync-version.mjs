// 把 package.json 的版本号同步到站点使用的版本模块，避免两处版本漂移。
// 该模块会被打进客户端产物，因此只包含版本号本身，不引入 package.json 的其他字段。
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
