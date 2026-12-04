// 自动合并判定的单一事实源。纯函数，不做任何 GitHub 调用，
// 自动合并脚本与端到端验收脚本共用这里的结论，避免两套判断标准。
import {canAutoMerge} from './policy.mjs'

export const SKIP = 'skip'
export const MERGE = 'merge'

// 依据策略与实际变更文件，判断本次 PR 是否具备自动合并资格。
export function policyEligibility(config, pr, files) {
  const reason = canAutoMerge(config, pr, files)
  return {eligible: reason === null, reason}
}

// 给出一条 PR 在给定条件下的自动合并决策。
export function decideAutoMerge({config, checksConclusion, eventType, author, files}) {
  const automation = (config && config.automation) || {}
  if (automation.mode !== 'auto') return {action: SKIP, reason: '未开启自动合并'}
  if (eventType !== 'pull_request') return {action: SKIP, reason: '不是 Pull Request 事件'}
  if (checksConclusion !== 'success') return {action: SKIP, reason: `检查结论为 ${checksConclusion}`}
  const {eligible, reason} = policyEligibility(config, {author}, files)
  if (!eligible) return {action: SKIP, reason}
  return {action: MERGE, reason: '符合自动合并条件'}
}
