// 讲义 Markdown 题目块解析/回写工具（兼容两种写法：子段末尾带 ::: 闭合；或 :::answer 后直接接 :::analysis）
// 供 tools/convert-tex 下的脚本使用
export function parseMdProblems(md) {
  const lines = md.split('\n')
  const blocks = []
  let i = 0
  const nextNonEmpty = (k) => {
    while (k < lines.length && lines[k].trim() === '') k++
    return k < lines.length ? lines[k].trim() : ''
  }
  while (i < lines.length) {
    if (/^:::problem\b/.test(lines[i].trim())) {
      const start = i
      const header = lines[i]
      i++
      const sections = { stem: [] }
      let cur = 'stem'
      while (i < lines.length) {
        const t = lines[i].trim()
        if (/^:::(hint|answer|analysis)\s*$/.test(t)) { cur = t.slice(3).trim(); sections[cur] = []; i++; continue }
        if (/^:::\s*$/.test(t)) {
          i++
          const nxt = nextNonEmpty(i)
          if (cur !== 'stem' && nxt.startsWith(':::') && !nxt.startsWith(':::problem')) { cur = 'stem'; continue }
          break
        }
        sections[cur].push(lines[i])
        i++
      }
      blocks.push({ start, end: i, header, sections })
    } else i++
  }
  return blocks
}

export function serializeProblem(b) {
  const out = [b.header]
  const clean = (a) => a.join('\n').replace(/^\n+|\n+$/g, '')
  const stem = clean(b.sections.stem)
  if (stem) out.push(stem)
  const hasSection = ['hint', 'answer', 'analysis'].some((k) => b.sections[k])
  if (!hasSection) { out.push(':::'); return out.join('\n') }
  for (const k of ['hint', 'answer', 'analysis']) {
    if (b.sections[k]) {
      out.push(`:::${k}`)
      out.push(clean(b.sections[k]))
      out.push(':::')
    }
  }
  out.push(':::')
  return out.join('\n')
}

export function rebuildMd(md, transform = (b) => serializeProblem(b)) {
  const lines = md.split('\n')
  const blocks = parseMdProblems(md)
  if (!blocks.length) return md
  const gaps = []
  const parts = []
  let pos = 0
  for (const b of blocks) {
    gaps.push(lines.slice(pos, b.start).join('\n'))
    parts.push(transform(b))
    pos = b.end
  }
  const tail = lines.slice(pos).join('\n')
  let out = (gaps[0] ? gaps[0] + '\n' : '') + parts[0]
  for (let i = 1; i < blocks.length; i++) {
    out += '\n' + (gaps[i] ? gaps[i] + '\n' : '') + parts[i]
  }
  out += '\n' + tail
  return out
}
