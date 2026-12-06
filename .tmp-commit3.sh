#!/usr/bin/env bash
set -u
cd /workspace
export GIT_HTTP_LOW_SPEED_LIMIT=1000 GIT_HTTP_LOW_SPEED_TIME=20
echo '=== 本轮改动 ==='
git status --short
echo '=== 截图体积 ==='
ls -l docs/screenshots/print-doc.png | awk '{print $5" 字节"}'
git add -A
echo '=== 暂存区敏感串扫描 ==='
H=$(git diff --cached | grep -nE 'github_pat_|ghp_|npm_[A-Za-z0-9]{20,}|BEGIN [A-Z ]*PRIVATE KEY' | head -3)
[ -n "$H" ] && echo "$H" || echo '  无敏感串 ✓'
echo '=== 暂存区是否误收运行时目录 ==='
B=$(git diff --cached --name-only | grep -E '^(\.archon|\.plugin-cache|\.skills|\.home|\.mavis|node_modules|\.handoff|content/\.vitepress/dist|content/public/search)/' | head -3)
[ -n "$B" ] && echo "$B" || echo '  无 ✓'

MODEL='minimax/MiniMax-M3.1-Flash'
TS=$(date +"%Y-%m-%dT%H:%M:%S%:z")
git commit -q -m "feat: 补齐打印版式，并把 V0.1.7 的验收记录写进文档" \
  -m "设计基线 §8 要求打印时输出纯文档：隐藏顶栏、侧边栏、搜索区、结果区、主题切换与交互按钮，保留面包屑、标题层级、正文、表格、提示块与页脚署名，目录展开为静态列表，表格去掉粘性表头并保留实线边框，深色底块改浅底加细边框。VitePress 1.6.4 的默认主题没有任何 @media print 规则，直接打印会把整套壳层一起印出来，现按基线补齐。" \
  -m "页内目录在 DOM 里本就排在正文之前，改为静态定位后自然落到打印页首，无需改主题结构。补 6 项回归测试锁住打印规则。docs/验收记录.md 增补 V0.1.7 段落：检索改造与打印版式的实测数据、截图引用，以及尚未验证的部分。" \
  -m "模型：$MODEL" -m "时间：$TS"
git log --oneline -2
echo '=== 推送 ==='
for i in 1 2 3; do
  if timeout 90 git push -q "https://${GITHUB_TOKEN}@github.com/ganmayou2333/wikiloom.git" preview 2>/tmp/pp.err; then echo "  第 $i 次推送成功 ✓"; break; fi
  echo "  第 $i 次失败: $(tail -1 /tmp/pp.err)"
  [ $i -lt 3 ] && sleep $((5 * i))
done
rm -f /tmp/pp.err
echo '=== 远端 preview 确认 ==='
timeout 40 curl -sS "https://api.github.com/repos/ganmayou2333/wikiloom/branches/preview" -H "Authorization: Bearer ${GITHUB_TOKEN}" -H "Accept: application/vnd.github+json" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const j=JSON.parse(s);console.log('  远端 sha: '+j.commit.sha.slice(0,10))})"
git rev-parse preview | cut -c1-10 | sed 's/^/  本地 sha: /'