// doc2x 文本（\(...\)、\[...\]、\circled、tabular 等）→ 本站 Markdown（$...$、$$...$$、GFM 表格）
const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳'

function circled(n) {
  return CIRCLED[n - 1] || `(${n})`
}

function stripMisc(s) {
  return s
    // OCR 的插图块（图片本身已丢弃，只留下空 center + 图注）
    .replace(/\\begin\{center\}[\s\S]*?\\end\{center\}/g, ' ')
    .replace(/\\includegraphics(?:\[[^\]]*\])?\{[^}]*\}/g, '')
    .replace(/\\(?:hspace|vspace)\*?\{[^}]*\}/g, ' ')
    .replace(/\\begin\{center\}|\\end\{center\}/g, '')
    .replace(/\\adjustbox\{[^}]*\}/g, '')
    .replace(/\\cline\{[^}]*\}/g, '')
    .replace(/\\hline/g, '')
    .replace(/\\rule\{[^}]*\}\{[^}]*\}/g, '')
    .replace(/\\phantom\{[^}]*\}/g, '')
    .replace(/\\HRule/g, '')
    .replace(/\\newpage|\\clearpage|\\vfill|\\hfill/g, '')
}

function convertTabular(s) {
  // 粗略把 tabular 转成 GFM 表格（只保留文本，复杂合并单元格会丢失）
  return s.replace(/\\begin\{tabular\}\{[^}]*\}([\s\S]*?)\\end\{tabular\}/g, (all, body) => {
    const rows = body
      .split(/\\\\/)
      .map((r) => r.replace(/\\hline|\\cline\{[^}]*\}/g, '').trim())
      .filter(Boolean)
      .map((r) => r.split('&').map((c) => c.replace(/\s+/g, ' ').trim()))
    if (!rows.length) return ''
    const cols = Math.max(...rows.map((r) => r.length))
    const pad = (r) => Array.from({ length: cols }, (_, i) => r[i] || '')
    const lines = []
    lines.push('| ' + pad(rows[0]).join(' | ') + ' |')
    lines.push('| ' + Array(cols).fill('---').join(' | ') + ' |')
    for (let i = 1; i < rows.length; i++) lines.push('| ' + pad(rows[i]).join(' | ') + ' |')
    return '\n\n' + lines.join('\n') + '\n\n'
  })
}

function fixMathBody(m) {
  return m
    .replace(/\\circled\{(\d+)\}/g, (_, d) => circled(Number(d)))
    .replace(/\\lt\b/g, '<')
    .replace(/\\gt\b/g, '>')
    .replace(/\\vspace\*?\{[^}]*\}/g, ' ')
    .replace(/\\(?:hspace|hspace\*)\{[^}]*\}/g, '\\;')
    .replace(/\\text\{\\hspace\{[^}]*\}\}/g, '\\text{ }')
}

export function doc2xToMd(src) {
  if (!src) return ''
  let s = src.replace(/\r/g, '')
  s = stripMisc(s)
  s = convertTabular(s)
  // display math \[ ... \]
  s = s.replace(/\\\[([\s\S]*?)\\\]/g, (_, m) => '\n\n$$\n' + fixMathBody(m).trim() + '\n$$\n\n')
  // inline math \( ... \) (非贪婪，跨行也允许)
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_, m) => '$' + fixMathBody(m).replace(/\n+/g, ' ').trim() + '$')
  // stray TeX text formatting
  s = s.replace(/\\textbf\{([^{}]*)\}/g, '**$1**')
  s = s.replace(/\\emph\{([^{}]*)\}/g, '*$1*')
  s = s.replace(/\\(?:noindent|indent|par)\b/g, '')
  s = s.replace(/\\circled\{(\d+)\}/g, (_, d) => circled(Number(d)))
  // 丢掉孤立的图注（图1 / 图 2 / 图）段落
  s = s.replace(/^\s*图\s*\d*\s*$/gm, '')
  s = s.replace(/~+/g, ' ')
  s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n')
  return s.trim()
}

// 把变式内嵌的解答从题干里拆出来："... 解: ..." / "... 证明: ..." / "解法 1: ..."
export function splitEmbeddedSolution(text) {
  const m = /\n\s*(?:解法\s*\d*|解|证明|分析|解析)\s*[:：]/.exec(text)
  if (!m) return null
  const idx = m.index
  const after = text.slice(idx).replace(/^\n\s*(?:解法\s*\d*|解|证明|分析|解析)\s*[:：]\s*/, '')
  return { stem: text.slice(0, idx).trim(), solution: after.trim() }
}
