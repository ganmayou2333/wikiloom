// 站点级设置的单一事实源：主题色与署名在构建、主题和测试中共用同一份解析结果。
import settings from '../../wiki.config.json' with { type: 'json' }

export const accentColor = settings.accentColor || '#236b61'

export const siteHead = [['meta', { name: 'theme-color', content: accentColor }]]

export function resolveCredit(config) {
  return config && config.showCredit && config.footer ? config.footer : null
}

export const credit = resolveCredit(settings)
