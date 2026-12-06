// 站点级设置的单一事实源：版本、主题色与署名在构建、主题和测试中共用同一份解析结果。
import settings from '../../wiki.config.json' with { type: 'json' }
import { version, versionLabel } from './version.mjs'

export { version, versionLabel }

export const generator = `wikiloom ${versionLabel}`

export const accentColor = settings.accentColor || '#236b61'

export const siteHead = [
  ['meta', { name: 'theme-color', content: accentColor }],
  ['meta', { name: 'application-name', content: generator }]
]

// 署名默认附带框架版本号；站点所有者只需配置 footer 文案与开关。
export function resolveCredit(config) {
  if (!config || !config.showCredit || !config.footer) return null
  return `${config.footer} · ${versionLabel}`
}

export const credit = resolveCredit(settings)

// 页脚左侧的站点版权信息，可选；未配置时页脚只显示右侧署名。
export const copyright = (settings && settings.copyright) || ''

// 导航栏标识用站点自己的标题，不用框架名 —— 每个生成的站点都显示同一个名字
// 会让使用者以为这是框架的官方站点。
export const siteTitle = (settings && settings.title) || ''

// powered-by 署名的链接目标，可选；为空时署名只作纯文本。
export const poweredByUrl = (settings && settings.poweredByUrl) || ''

// 页脚徽章：站点可选的多种样式（Hosted by / 许可 / 站点标识）。
// 每项形如 { kind, label, name, href, mark }，kind 取 hosted | license | mark。
// 未配置或为空数组时不渲染任何徽章。
export function resolveBadges(config) {
  if (!config || !Array.isArray(config.badges)) return []
  return config.badges.filter((b) => b && typeof b === 'object' && b.kind)
}

export const badges = resolveBadges(settings)
