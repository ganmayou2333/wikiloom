import test from 'node:test'
import assert from 'node:assert/strict'
import {policyEligibility, expectedMerge, judge, overallConclusion} from '../scripts/e2e-decision.mjs'

const autoConf = {automation: {mode: 'auto', trustedAuthors: ['alice'], allowedPaths: ['content/'], deniedPaths: []}}
const doc = {filename: 'content/guide/e2e.md', status: 'added'}

test('可信作者在允许路径下具备自动合并资格', () => {
  const result = policyEligibility(autoConf, {author: 'alice'}, [doc])
  assert.equal(result.eligible, true)
})

test('不可信作者与删除重命名不具备资格，并给出原因', () => {
  const untrusted = policyEligibility(autoConf, {author: 'mallory'}, [doc])
  assert.equal(untrusted.eligible, false)
  assert.match(untrusted.reason, /可信名单/)
  const removed = policyEligibility(autoConf, {author: 'alice'}, [{...doc, status: 'removed'}])
  assert.equal(removed.eligible, false)
  assert.match(removed.reason, /人工审核/)
})

test('人工模式与检查失败都期望不合并', () => {
  const manual = expectedMerge({mode: 'manual', eligible: true, checkConclusion: 'success'})
  assert.equal(manual.merged, false)
  const failed = expectedMerge({mode: 'auto', eligible: true, checkConclusion: 'failure'})
  assert.equal(failed.merged, false)
})

test('自动模式且资格与检查都满足时期望合并', () => {
  const expected = expectedMerge({mode: 'auto', eligible: true, checkConclusion: 'success'})
  assert.equal(expected.merged, true)
})

test('judge 能识别实际行为与期望一致或背离', () => {
  const expected = expectedMerge({mode: 'auto', eligible: true, checkConclusion: 'success'})
  assert.equal(judge({expected, actualMerged: true}).pass, true)
  const bad = judge({expected, actualMerged: false})
  assert.equal(bad.pass, false)
  assert.match(bad.detail, /期望自动合并/)
  const manual = expectedMerge({mode: 'manual', eligible: true, checkConclusion: 'success'})
  assert.equal(judge({expected: manual, actualMerged: false}).pass, true)
  assert.equal(judge({expected: manual, actualMerged: true}).pass, false)
})

test('工作流启动失败必须计为失败，不能一直等待', () => {
  assert.equal(overallConclusion([{name: 'Trusted checks', status: 'completed', conclusion: 'startup_failure'}]), 'failure')
  assert.equal(overallConclusion([{name: 'Build', status: 'completed', conclusion: 'failure'}]), 'failure')
  assert.equal(overallConclusion([{name: 'Build', status: 'completed', conclusion: 'success'}]), 'success')
  assert.equal(overallConclusion([{name: 'Build', status: 'in_progress', conclusion: null}]), 'pending')
  assert.equal(overallConclusion([]), 'none')
})

test('GitHub CLI 的大写枚举必须被正确识别', () => {
  assert.equal(overallConclusion([{name: 'Build and check', status: 'COMPLETED', conclusion: 'SUCCESS'}]), 'success')
  assert.equal(overallConclusion([{name: 'Build and check', status: 'COMPLETED', conclusion: 'FAILURE'}]), 'failure')
  assert.equal(overallConclusion([{name: 'Trusted checks', status: 'COMPLETED', conclusion: 'STARTUP_FAILURE'}]), 'failure')
  assert.equal(overallConclusion([{name: 'Build and check', status: 'IN_PROGRESS', conclusion: null}]), 'pending')
})
