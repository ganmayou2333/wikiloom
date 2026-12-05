// Markdown 插件配置的唯一入口：站点构建与单元测试共用，避免测试与实际渲染脱节。
// VitePress 1.6.4 默认不启用任务列表插件，不接上时 `- [x]` 会原样输出为文本。
import taskLists from 'markdown-it-task-lists'

export function applyMarkdownPlugins(md) {
  md.use(taskLists, { enabled: true, label: true, labelAfter: true })
}
