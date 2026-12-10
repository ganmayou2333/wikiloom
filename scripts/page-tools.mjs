// 页面工具入口的地址构造：查看该页的提交历史、按目录新建同类页面。
// 纯函数——组件只负责渲染，地址拼接在这里单测，改动不必碰主题代码。
//
// 不做内容预填：GitHub 新建文件页的 ?value= 参数没法在构建环境实测，
// 不依赖未验证的参数，链接行为保持确定。

const GITHUB = 'https://github.com'

// 路径逐段编码（斜杠保留），中文文件名也能给出合法地址
function encodePath(path) {
  return String(path).split('/').map(encodeURIComponent).join('/')
}

// 输入：仓库、分支、页面相对路径（如 guide/demo.md）
// 输出：两个入口的地址；信息不全时返回 null（组件据此不渲染）
export function buildPageTools({ repo, branch, relativePath } = {}) {
  if (!repo || !branch || !relativePath) return null
  const base = GITHUB + '/' + repo
  const slash = relativePath.lastIndexOf('/')
  const dir = slash === -1 ? '' : relativePath.slice(0, slash)
  const createName = '新页面.md'
  const createPath = encodePath('content/' + (dir ? dir + '/' : '') + createName)
  return {
    history: base + '/commits/' + encodeURIComponent(branch) + '/content/' + encodePath(relativePath),
    create: base + '/new/' + encodeURIComponent(branch) + '/' + createPath,
  }
}
