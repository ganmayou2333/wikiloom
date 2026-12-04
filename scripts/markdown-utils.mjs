// Markdown 解析的统一入口：内容检查与站点导航共用同一套标题判定规则，
// 避免出现「内容检查通过、但导航用了另一个标题」这类不一致。
import MarkdownIt from 'markdown-it'

const markdown = new MarkdownIt()

export function headingTokens(source) {
  return markdown.parse(source, {})
}

// 返回第一个一级标题的文本；代码块里的 # 不会被当作标题。
export function firstHeading(source, fallback = '') {
  const tokens = headingTokens(source)
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].type === 'heading_open' && tokens[i].tag === 'h1') {
      const inline = tokens[i + 1]
      if (inline && inline.type === 'inline') return inline.content.trim()
    }
  }
  return fallback
}

export function countH1(source) {
  return headingTokens(source).filter(t => t.type === 'heading_open' && t.tag === 'h1').length
}
