// 端到端验收的判定逻辑。纯函数，不做任何 GitHub 调用，便于单元测试。
import {policyEligibility} from './merge-decision.mjs'

export {policyEligibility}

// 综合多次检查的结论：任一失败即失败；仍有未完成则视为未就绪。
// startup_failure 表示工作流根本没启动，必须计为失败，否则会一直空等。
// GitHub CLI 的 --json 输出使用大写枚举（COMPLETED / SUCCESS），比较前统一转小写。
export function overallConclusion(checks) {
  if (!checks.length) return 'none'
  const conclusionOf = c => String(c.conclusion || '').toLowerCase()
  const statusOf = c => String(c.status || '').toLowerCase()
  const bad = checks.some(c => ['failure', 'timed_out', 'cancelled', 'action_required', 'startup_failure', 'stale'].includes(conclusionOf(c)))
  if (bad) return 'failure'
  if (checks.some(c => statusOf(c) !== 'completed')) return 'pending'
  return 'success'
}

// 判定一组发布工作流在合并后是否都真的运行并成功。
// 只看主站会漏掉「备用源被静默跳过」这类问题，因此每个目标都要单独核对。
export function evaluatePublishTargets(targets) {
  const missing = targets.filter(t => !t.ran)
  const failed = targets.filter(t => t.ran && t.conclusion !== 'success')
  if (missing.length) {
    return { pass: false, detail: `合并后未运行的发布工作流：${missing.map(t => t.workflow).join('、')}` }
  }
  if (failed.length) {
    return { pass: false, detail: `发布工作流未成功：${failed.map(t => `${t.workflow}(${t.conclusion})`).join('、')}` }
  }
  return { pass: true, detail: `发布工作流均已成功运行：${targets.map(t => t.workflow).join('、')}` }
}

// 描述发布校验结果。验收文件只有落在站点内容目录里才会出现在 Pages 上，
// 其余情况只确认发布动作确实发生过，不能拿标记去比对线上页面。
export function describePages(pages) {
  if (!pages || !pages.checked) {
    return `跳过发布验证：${pages && pages.reason ? pages.reason : '未启用 GitHub Pages'}`
  }
  if (pages.mode === 'site-content') {
    return `Pages 页面包含验收标记：${pages.containsMarker ? '是' : '否'}（${pages.url || pages.reason || '未知地址'}）`
  }
  const deployment = pages.latestDeployment ? pages.latestDeployment.id : '未知'
  return `验收文件不在站点内容目录，已确认发布动作发生：Pages 部署 ${deployment}（${pages.site}）`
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
