// 端到端验收的判定逻辑。纯函数，不做任何 GitHub 调用，便于单元测试。
import {canAutoMerge} from './policy.mjs'

// 依据配置、可信名单与实际变更文件，判断本次 PR 是否具备自动合并资格。
export function policyEligibility(config, pr, files) {
  const reason = canAutoMerge(config, pr, files)
  return { eligible: reason === null, reason }
}

// 给出一条 PR 在给定审核模式与检查结论下应有的最终状态。
export function expectedMerge({mode, eligible, checkConclusion}) {
  if (checkConclusion !== 'success') {
    return { merged: false, reason: `检查结论为 ${checkConclusion}，不应合并` }
  }
  if (!eligible) {
    return { merged: false, reason: '不符合自动合并条件，应保留为开放状态交由人工审核' }
  }
  if (mode !== 'auto') {
    return { merged: false, reason: '审核模式为人工，PR 不应被自动合并' }
  }
  return { merged: true, reason: '符合自动合并条件且检查通过，应自动合并' }
}

// 比对期望与实际，给出通过或失败结论。
export function judge({expected, actualMerged}) {
  if (expected.merged === actualMerged) {
    return { pass: true, detail: expected.reason }
  }
  return {
    pass: false,
    detail: expected.merged
      ? `期望自动合并，实际未合并：${expected.reason}`
      : `期望不自动合并，实际却合并了：${expected.reason}`
  }
}
