// 徽章图标：全部用内联 SVG 现场绘制，不引外部图片文件。
// MASTER.md 六禁第 4 条：装饰一律 CSS 伪元素 / 内联 SVG，<img> 仅限图标目录。

const SVG_OPEN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
const SVG_CLOSE = '</svg>'

// 正六边形（尖顶朝上）顶点
function hexPoints(cx, cy, r) {
  const dx = (Math.sqrt(3) / 2) * r
  const pts = [
    [cx, cy - r],
    [cx + dx, cy - r / 2],
    [cx + dx, cy + r / 2],
    [cx, cy + r],
    [cx - dx, cy + r / 2],
    [cx - dx, cy - r / 2],
  ]
  return pts.map((p) => p[0].toFixed(2) + ',' + p[1].toFixed(2)).join(' ')
}

// 蜂窝：中心一个实心，周围六个描边
export function hexMark() {
  const r = 3
  const dx = (Math.sqrt(3) / 2) * r
  const dy = 1.5 * r
  const centers = [
    [12, 12],
    [12 + 2 * dx, 12],
    [12 - 2 * dx, 12],
    [12 + dx, 12 - dy],
    [12 - dx, 12 - dy],
    [12 + dx, 12 + dy],
    [12 - dx, 12 + dy],
  ]
  const shapes = centers
    .map((c, i) => {
      const fill = i === 0 ? 'currentColor' : 'none'
      const opacity = i === 0 ? '1' : '.45'
      return (
        '<polygon points="' + hexPoints(c[0], c[1], r) + '" fill="' + fill +
        '" stroke="currentColor" stroke-width="1.3" stroke-linejoin="miter" opacity="' + opacity + '"/>'
      )
    })
    .join('')
  return SVG_OPEN + shapes + SVG_CLOSE
}

// 花瓣环：十二枚花瓣围成一圈，中心留空
export function bloomMark() {
  const petals = []
  for (let i = 0; i < 12; i++) {
    const angle = i * 30
    petals.push(
      '<ellipse cx="12" cy="7.4" rx="2" ry="3.6" fill="currentColor" transform="rotate(' +
      angle + ' 12 12)" opacity=".8"/>'
    )
  }
  return SVG_OPEN + petals.join('') + SVG_CLOSE
}

// 织机：折角纸页 + 交织的经纬线（站点标识）
export function loomMark() {
  return (
    SVG_OPEN +
    '<path d="M3 3h13l5 5v13H3z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="miter"/>' +
    '<path d="M16 3v5h5" stroke="currentColor" stroke-width="1.7" stroke-linejoin="miter"/>' +
    '<path d="M6.5 9.5h11M6.5 13h11M6.5 16.5h11" stroke="currentColor" stroke-width="1.1" opacity=".45"/>' +
    '<path d="M10 7v12" stroke="currentColor" stroke-width="1.1" opacity=".45"/>' +
    '<rect x="8.2" y="11.2" width="3.6" height="3.6" fill="currentColor"/>' +
    SVG_CLOSE
  )
}

export const MARKS = {
  hex: hexMark(),
  bloom: bloomMark(),
  loom: loomMark(),
}

export const MARK_IDS = Object.keys(MARKS)
