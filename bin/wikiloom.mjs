#!/usr/bin/env node
// wikiloom（织识）—— 从本包生成一个新的 Wiki 仓库骨架。
//
// 用法：npx wikiloom <站点名> [目标目录]
//   站点名同时作为 npm 包名（须为合法的小写短横线名）与站点标题。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf8'))

// docs/ 按**白名单**分发：只有对任何新站点都成立的文档才跟着走。
// 模板仓库自己的《验收记录》与 screenshots/ 截图是对 wikiforge 自身在某个具体
// 仓库上的实跑记录与示例站外观，对新站点不成立，整目录复制会误导使用者。
const COPY_DIRS = ['content', 'scripts', 'tests', '.github', 'design-system']
const COPY_DOCS = ['acceptance.md', 'troubleshooting.md']
const COPY_FILES = ['wiki.config.json', '.markdownlint-cli2.jsonc', 'wrangler.jsonc', 'LICENSE', 'LICENSE-CONTENT', 'CHANGELOG.md']
const SKIP = new Set(['node_modules', '.git', '.e2e', 'cache', 'dist', 'pages'])
// 构建期生成的检索索引：新站点自己会重新生成，不跟着模板走
const GENERATED = ['content/public/search']

function fail(message) {
  console.error(`wikiloom: ${message}`)
  process.exit(2)
}

function usage() {
  console.log('用法：npx wikiloom <站点名> [目标目录]')
  console.log('示例：npx wikiloom my-wiki ./my-wiki')
}

function copyDir(from, to, relative = '') {
  fs.mkdirSync(to, { recursive: true })
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue
    const src = path.join(from, entry.name)
    const dst = path.join(to, entry.name)
    const next = relative ? relative + '/' + entry.name : entry.name
    if (GENERATED.includes(next)) continue
    if (entry.isDirectory()) copyDir(src, dst, next)
    else fs.copyFileSync(src, dst)
  }
}

function sitePackage(name) {
  return {
    name,
    version: pkg.version,
    private: true,
    type: 'module',
    license: pkg.license,
    description: '由织识（wikiloom）生成的 Wiki 站点',
    engines: pkg.engines,
    scripts: {
      dev: pkg.scripts.dev,
      build: pkg.scripts.build,
      preview: pkg.scripts.preview,
      check: pkg.scripts.check,
      'search:build': pkg.scripts['search:build'],
      test: pkg.scripts.test,
      'verify:e2e': pkg.scripts['verify:e2e']
    },
    devDependencies: pkg.devDependencies,
    overrides: pkg.overrides
  }
}

const SITE_GITIGNORE = [
  'node_modules/',
  'content/.vitepress/cache/',
  'content/.vitepress/dist/',
  '.e2e/',
  '*.log',
  '.env',
  ''
].join('\n')

const args = process.argv.slice(2)
if (args.includes('--help') || args.includes('-h') || args.length === 0) {
  usage()
  process.exit(args.length === 0 ? 2 : 0)
}

const name = args[0]
const target = path.resolve(args[1] || name)
if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) fail(`站点名必须是合法的小写短横线名：${name}`)
if (fs.existsSync(target) && fs.readdirSync(target).length > 0) fail(`目标目录非空：${target}`)

fs.mkdirSync(target, { recursive: true })
for (const dir of COPY_DIRS) {
  const src = path.join(pkgRoot, dir)
  if (fs.existsSync(src)) copyDir(src, path.join(target, dir))
}
for (const file of COPY_FILES) {
  const src = path.join(pkgRoot, file)
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(target, file))
}
for (const file of COPY_DOCS) {
  const src = path.join(pkgRoot, 'docs', file)
  if (fs.existsSync(src)) {
    fs.mkdirSync(path.join(target, 'docs'), { recursive: true })
    fs.copyFileSync(src, path.join(target, 'docs', file))
  }
}

const configPath = path.join(target, 'wiki.config.json')
if (fs.existsSync(configPath)) {
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'))
  config.title = name
  config.description = `由织识（wikiloom）生成的 ${name}`
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8')
}

// 站点实例（基线 + 实例 = 单一真相源）：新站点必须带一份实例，
// 只写令牌覆盖值 / 特例 / 冻结面 / 验收命令，通用规则留在基线里。
const instancePath = path.join(target, 'docs', 'design-system', 'MASTER.md')
const instanceStub = path.join(pkgRoot, 'bin', 'site-instance.stub.md')
if (fs.existsSync(instanceStub)) {
  fs.mkdirSync(path.dirname(instancePath), { recursive: true })
  fs.writeFileSync(instancePath, fs.readFileSync(instanceStub, 'utf8')
    .replace(/\{\{SITE_NAME\}\}/g, name)
    .replace(/\{\{SITE_VERSION\}\}/g, pkg.version), 'utf8')
}

fs.writeFileSync(path.join(target, 'package.json'), JSON.stringify(sitePackage(name), null, 2) + '\n', 'utf8')
fs.writeFileSync(path.join(target, '.gitignore'), SITE_GITIGNORE, 'utf8')
fs.writeFileSync(
  path.join(target, 'README.md'),
  `# ${name}\n\n由 [织识（wikiloom）](https://www.npmjs.com/package/wikiloom) v${pkg.version} 生成。\n\n当前版本：**V${pkg.version}**\n\n## 本地开发\n\n\`\`\`sh\nnpm install\nnpm run dev\n\`\`\`\n\n## 部署\n\n1. 在仓库 Settings → Pages → Build and deployment → Source 选择 GitHub Actions。
2. 提交到默认分支，Actions 会自动构建并发布。
3. 在 wiki.config.json 里配置站点名称、简介与审核模式。\n`,
  'utf8'
)

console.log(`已生成 ${name} → ${target}`)
console.log('下一步：')
console.log(`  cd ${path.relative(process.cwd(), target) || '.'}`)
console.log('  npm install')
console.log('  npm run dev          # 本地预览')
console.log('  npm run check        # 内容检查 + Markdown 检查 + 构建')
console.log('然后在仓库 Settings → Pages 选择 GitHub Actions，并按需调整 wiki.config.json 的审核模式。')
