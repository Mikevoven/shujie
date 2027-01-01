#!/usr/bin/env node
// ============================================================
// 必修一讲义 LaTeX → 网站 Markdown 转换器
// ------------------------------------------------------------
// 读取  必修一讲义/tex/Chapter0X_SY.tex 下的 34 节课时源文件，
// 输出  src/content/bixiu1/chX/sY.md（与第 0 章同格式：
//       Markdown + $…$ / $$…$$ + :::problem 围栏题目卡片）
// 同时把 \includegraphics 引用的 PDF 插图用 pdftoppm 转成 PNG，
// 放到 public/figures/chX/ 下（页面以 ./figures/… 相对路径引用）。
//
// 用法：
//   node tools/convert-tex/convert.mjs            # 转全部章节 + 转图
//   node tools/convert-tex/convert.mjs --no-figures
//   node tools/convert-tex/convert.mjs --only ch1 # 只转第 1 章
//
// 说明：讲义里题目几乎只有题干（文档类 result=noanswer），
// 只有 Chapter01_S1 的 9 处 \begin{solution} 和 Chapter02_S3 的
// 被注释掉的解析可以直接恢复，其余题目答案/解析留空。
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import katex from 'katex'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PROJ = path.resolve(__dirname, '../..')
const TEX_DIR = process.env.TEX_DIR || 'C:/Users/19651/Desktop/教学/必修一讲义/tex'
const TEX_ROOT = path.dirname(TEX_DIR)
const OUT_DIR = path.join(PROJ, 'src/content/bixiu1')
const PUBLIC_FIG = path.join(PROJ, 'public/figures')
const ARGS = process.argv.slice(2)
const ONLY = (ARGS[ARGS.indexOf('--only') + 1] ?? '').match(/^ch\d$/) ? ARGS[ARGS.indexOf('--only') + 1] : ''
const NO_FIGURES = ARGS.includes('--no-figures')

const report = {
  files: [],
  unknownTextCmds: new Map(),
  warnings: [],
  katexErrors: [],
  missingFigs: [],
  problemsWithoutSolution: 0,
  problemsWithSolution: 0,
  figures: new Map(), // 规范化后的相对路径 -> { pdfAbs, outAbs }
}

// ---------- 字符映射 ----------
const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳'
function circled(n) {
  return CIRCLED[n - 172] ?? `(${n})`
}
function roman(n) {
  const map = [[10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]
  let s = ''
  for (const [v, r] of map) while (n >= v) { s += r; n -= v }
  return s
}

// ---------- 基础读取工具 ----------
function readGroup(s, start) {
  if (s[start] !== '{') return null
  let depth = 0
  for (let i = start; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue }
    if (s[i] === '{') depth++
    else if (s[i] === '}') { depth--; if (depth === 0) return { content: s.slice(start + 1, i), end: i + 1 } }
  }
  return null
}
function readDelimited(s, start, open, close) {
  if (s[start] !== open) return null
  let depth = 1, brace = 0
  for (let i = start + 1; i < s.length; i++) {
    const c = s[i]
    if (c === '\\') { i++; continue }
    if (c === '{') brace++
    else if (c === '}') brace--
    else if (brace === 0 && c === open) depth++
    else if (brace === 0 && c === close) { depth--; if (depth === 0) return { content: s.slice(start + 1, i), end: i + 1 } }
  }
  return null
}
function findEnvEnd(src, from, env) {
  const re = /\\(begin|end)\s*\{([^{}]+)\}/g
  re.lastIndex = from
  let depth = 1, m
  while ((m = re.exec(src))) {
    if (m[2] !== env) continue
    if (m[1] === 'begin') depth++
    else { depth--; if (depth === 0) return { bodyEnd: m.index, after: m.index + m[0].length } }
  }
  return null
}
function findDollar(src, from, isDouble) {
  for (let i = from; i < src.length; i++) {
    if (src[i] === '\\') { i++; continue }
    if (isDouble) { if (src[i] === '$' && src[i + 1] === '$') return i }
    else if (src[i] === '$') return i
  }
  return -1
}
function findDisplayClose(src, from, token) {
  for (let i = from; i < src.length; i++) {
    if (src[i] === '\\') {
      if (src.startsWith(token, i) && src[i - 1] !== '\\') return i
      if (src[i + 1] === '\\') { i++; continue }
      i++
    }
  }
  return -1
}

// ---------- 顶层切分（跳过花括号 / 环境 / 数学） ----------
function splitControlled(s, matchSep) {
  const parts = []
  let cur = ''
  let depth = 0
  let math = 0
  const envs = []
  let i = 0
  while (i < s.length) {
    const c = s[i]
    if (c === '\\') {
      const beg = /^\\begin\s*\{([^{}]+)\}/.exec(s.slice(i, i + 120))
      if (beg) { envs.push(beg[1]); cur += beg[0]; i += beg[0].length; continue }
      const en = /^\\end\s*\{([^{}]+)\}/.exec(s.slice(i, i + 120))
      if (en) { if (envs.length) envs.pop(); cur += en[0]; i += en[0].length; continue }
      const top = envs.length === 0 && depth === 0 && math === 0
      const m = top ? matchSep(s, i) : 0
      if (m) { parts.push(cur); cur = ''; i += m; continue }
      const nxt = s[i + 1]
      if (nxt && !/[a-zA-Z]/.test(nxt)) { cur += s.slice(i, i + 2); i += 2; continue }
      cur += c; i++; continue
    }
    const top = envs.length === 0 && depth === 0 && math === 0
    if (c === '{') { depth++; cur += c; i++; continue }
    if (c === '}') { depth = Math.max(0, depth - 1); cur += c; i++; continue }
    if (c === '$') { math = math ? 0 : 1; cur += c; i++; continue }
    if (top) {
      const m = matchSep(s, i)
      if (m) { parts.push(cur); cur = ''; i += m; continue }
    }
    cur += c; i++
  }
  parts.push(cur)
  return parts
}

// 按 \item / \task 切分，返回 { lead, items: [{label, body}] }
function splitItems(body, cmd) {
  const labels = []
  const parts = splitControlled(body, (s, i) => {
    if (s.startsWith('\\' + cmd, i) && !/[a-zA-Z]/.test(s[i + 1 + cmd.length] || '')) {
      let j = i + 1 + cmd.length
      while (s[j] === ' ' || s[j] === '\t') j++
      let label = null
      if (s[j] === '[') {
        let brace = 0, depth = 0, k = j + 1
        for (; k < s.length; k++) {
          const ch = s[k]
          if (ch === '\\') { k++; continue }
          if (ch === '{') brace++
          else if (ch === '}') brace--
          else if (ch === '[' && brace === 0) depth++
          else if (ch === ']' && brace === 0) { if (depth === 0) break; depth-- }
        }
        label = s.slice(j + 1, k); j = k + 1
      }
      labels.push(label)
      return j - i
    }
    return 0
  })
  return {
    lead: parts[0].trim(),
    items: parts.slice(1).map((t, k) => ({ label: labels[k] ?? null, body: t })),
  }
}

// ---------- 插图引用 ----------
function figureMd(rawPath) {
  let p = rawPath.trim()
  if (!/\.(pdf|png|jpe?g|svg)$/i.test(p)) p += '.pdf'
  const pdfAbs = path.join(TEX_ROOT, p)
  const norm = p
    .replace(/^images\//, '')
    .replace(/^第(\d+)章/, (_, d) => `ch${d}`)
    .replace(/^预备章/, 'ch0')
    .replace(/\.pdf$/i, '.png')
  report.figures.set(norm, { pdfAbs, outAbs: path.join(PUBLIC_FIG, norm) })
  return `![图](./figures/${norm})`
}

// ---------- 数学公式修补 ----------
// align* 里的 \intertext{文字 $公式$}：KaTeX 不支持，拆成 \text{文字}公式 的独立一行
function intertextToAligned(s) {
  let out = '', i = 0
  const NM = '\\intertext'
  while (i < s.length) {
    const idx = s.indexOf(NM, i)
    if (idx === -1) { out += s.slice(i); break }
    out += s.slice(i, idx)
    let p = idx + NM.length
    while (p < s.length && /\s/.test(s[p])) p++
    if (s[p] === '{') {
      const g = readGroup(s, p)
      if (g) {
        const parts = g.content.split('$')
        out += parts.map((seg, k) => (k % 2 === 1 ? seg : seg.trim() ? `\\text{${seg}}` : '')).join('') + '\\\\[4pt]'
        i = g.end
        continue
      }
    }
    out += NM
    i = idx + NM.length
  }
  return out
}

// 行内 $…$ 的结束位置：跳过转义 \$ 以及 \text{…$x$…} 花括号内的 $（LaTeX 里 \text 中可嵌行内公式）
function findClosingInlineDollar(s, from) {
  let depth = 0
  for (let j = from; j < s.length; j++) {
    const c = s[j]
    if (c === '\\') { j++; continue }
    if (c === '{') depth++
    else if (c === '}') { if (depth > 0) depth-- }
    else if (c === '$' && depth === 0) return j
  }
  return -1
}

// \text{…$x$…}：KaTeX 的 \text 里不能再出现 $，拆成 \text{…}x\text{…}
function fixNestedTextMath(s) {
  const names = ['\\text', '\\textbf', '\\textit', '\\textrm', '\\textup']
  for (let pass = 0; pass < 3; pass++) {
    let out = '', i = 0, changed = false
    outer: while (i < s.length) {
      for (const nm of names) {
        if (s.startsWith(nm, i) && !/[a-zA-Z]/.test(s[i + nm.length] || '')) {
          let p = i + nm.length
          while (p < s.length && /\s/.test(s[p])) p++
          if (s[p] === '{') {
            const g = readGroup(s, p)
            if (g && g.content.includes('$')) {
              const parts = g.content.split('$')
              out += parts.map((seg, k) => (k % 2 === 1 ? seg : seg ? `\\text{${seg}}` : '')).join('')
              i = g.end
              changed = true
              continue outer
            }
          }
        }
      }
      out += s[i]; i++
    }
    s = out
    if (!changed) break
  }
  return s
}

function fixMath(m) {
  let s = intertextToAligned(m)
  s = fixNestedTextMath(s)
  s = s.replace(/\\rtc\b/g, '\\substack{\\Rightarrow\\\\[-2pt]\\nLeftarrow}')
  s = s.replace(/\\ltc\b/g, '\\substack{\\nRightarrow\\\\[-2pt]\\Leftarrow}')
  s = s.replace(/\\parallelogram\b/g, '\\text{▱}')
  s = s.replace(/\\ding\s*\{(\d+)\}/g, (_, d) => `\\text{${circled(+d)}}`)
  s = s.replace(/\\paren\b/g, '\\text{（\\quad）}')
  s = s.replace(/\\fillin\b\s*(?:\[[^\]]*\]){0,2}/g, '\\underline{\\hspace{3em}}')
  s = s.replace(/\\qopname\s*\\relax\s*o\s*\{([^{}]*)\}/g, (_, x) => `\\operatorname{${x}}`)
  s = s.replace(/\\hfill\b/g, '\\quad')
  s = s.replace(/\\rule\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '\\underline{\\hspace{$1}}')
  return s.trim()
}

// ---------- 文本（非数学）转换 ----------
const TOK = '\u0001'
const RULES = [
  [/\\\\\*?(?:\[[^\]]*\])?/g, ' '],
  [/\\newline\b/g, ' '],
  [/\\(?:vspace|hspace)\*?\s*\{[^{}]*\}/g, ' '],
  [/\\(?:vfill|hfill|newpage|clearpage|noindent|centering|small|footnotesize|scriptsize|tiny|large|Large|LARGE|huge|Huge|normalsize|medskip|bigskip|smallskip|relax|displaystyle|raggedright|raggedleft|arraybackslash|par|fill|strut|leavevmode|maketitle|tableofcontents|quad|qquad)\b/g, ' '],
  [/\\[,;:!]/g, ' '],
  [/\\renewcommand\s*\{\\arraystretch\}\s*\{[^{}]*\}/g, ''],
  [/\\setlength\s*\{[^{}]*\}\s*\{[^{}]*\}/g, ''],
  [/\\usetikzlibrary\s*\{[^{}]*\}/g, ''],
  [/\\(?:label|index|hypertarget)\s*\{[^{}]*\}/g, ''],
  [/\\ref\s*\{[^{}]*\}/g, ''],
  [/\\rule\s*\{[^{}]*\}\s*\{[^{}]*\}/g, '______'],
  [/\\raisebox\s*\{[^{}]*\}\s*/g, ''],
  [/\\ding\s*\{(\d+)\}/g, (_, d) => circled(+d)],
  [/\\paren\b/g, '（　　）'],
  [/\\fillin\b\s*(?:\[[^\]]*\]){0,2}/g, '______'],
  [/\\qopname\s*\\relax\s*o\s*\{([^{}]*)\}/g, ''],
  [/\\includegraphics\s*(?:\[[^\]]*\])?\s*\{([^{}]+)\}/g, (_, p) => figureMd(p)],
  [/\\makecell\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/g, (_, c) => c.split(/\\\\/).join('；')],
  [/\\shortstack\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/g, (_, c) => c.split(/\\\\/).join(' / ')],
  [/\\textbf\s*\{([^{}]*)\}/g, '**$1**'],
  [/\\emph\s*\{([^{}]*)\}/g, '*$1*'],
  [/\\underline\s*\{([^{}]*)\}/g, '$1'],
  [/\\text\s*\{([^{}]*)\}/g, '$1'],
  [/\\checkmark\b/g, '✓'],
  [/\\ldots\b/g, '…'],
  [/\\dots\b/g, '…'],
  [/\\%/g, '%'], [/\\&/g, '&'], [/\\#/g, '#'], [/\\_/g, '_'],
  [/\\ /g, ' '],
  [/~/g, ' '],
  [/---/g, '——'],
  [/(?<!-)--(?!-)/g, '—'],
  [/``/g, '“'],
  [/''/g, '”'],
]

// \multicolumn{n}{spec}{内容} / \multirow{n}{宽}{内容} → 只保留内容
function unwrapMultiGroups(s) {
  const names = ['\\multicolumn', '\\multirow']
  let out = '', i = 0
  outer: while (i < s.length) {
    for (const nm of names) {
      if (s.startsWith(nm, i) && !/[a-zA-Z]/.test(s[i + nm.length] || '')) {
        let p = i + nm.length
        const groups = []
        for (let g = 0; g < 3; g++) {
          while (p < s.length && /\s/.test(s[p])) p++
          if (s[p] === '{') {
            const r = readGroup(s, p)
            if (r) { groups.push(r.content); p = r.end; continue }
          }
          break
        }
        if (groups.length === 3) { out += groups[2]; i = p; continue outer }
      }
    }
    out += s[i]; i++
  }
  return out
}

// \makecell{..} / \shortstack{..}：按顶层 \\ 拆成多行文字
function unwrapSimpleCmdGroups(s) {
  const pats = [
    { nm: '\\makecell', joiner: '；' },
    { nm: '\\shortstack', joiner: ' / ' },
  ]
  for (const { nm, joiner } of pats) {
    let out = '', i = 0
    while (i < s.length) {
      if (s.startsWith(nm, i) && !/[a-zA-Z]/.test(s[i + nm.length] || '')) {
        let p = i + nm.length
        while (p < s.length && /\s/.test(s[p])) p++
        if (s[p] === '[') {
          const d = readDelimited(s, p, '[', ']')
          if (d) { p = d.end; while (p < s.length && /\s/.test(s[p])) p++ }
        }
        if (s[p] === '{') {
          const g = readGroup(s, p)
          if (g) { out += g.content.split(/\\\\/).join(joiner); i = g.end; continue }
        }
      }
      out += s[i]; i++
    }
    s = out
  }
  return s
}

// \textbf{..} / \emph{..} / \underline{..} / \text{..}：支持嵌套花括号
function unwrapInlineGroups(s) {
  const specs = [
    { nm: '\\textbf', pre: '**', post: '**' },
    { nm: '\\emph', pre: '*', post: '*' },
    { nm: '\\underline', pre: '', post: '' },
    { nm: '\\text', pre: '', post: '' },
  ]
  for (let pass = 0; pass < 4; pass++) {
    let changed = false
    for (const { nm, pre, post } of specs) {
      let out = '', i = 0
      while (i < s.length) {
        if (s.startsWith(nm, i) && !/[a-zA-Z]/.test(s[i + nm.length] || '')) {
          let p = i + nm.length
          while (p < s.length && /\s/.test(s[p])) p++
          if (s[p] === '{') {
            const g = readGroup(s, p)
            if (g) {
              const body = g.content
              out += /^\s*\\hspace/.test(body) ? '______' : pre + body + post
              i = g.end; changed = true; continue
            }
          }
        }
        out += s[i]; i++
      }
      if (changed) s = out
    }
    if (!changed) break
  }
  return s
}

function convText(input, where = '') {
  // 1) 先把 $…$ 数学段抽成占位符，避免命令参数里含数学时匹配不到
  const maths = []
  let s = ''
  for (let i = 0; i < input.length;) {
    const c = input[i]
    if (c === '\\') {
      const nx = input[i + 1]
      if (nx === '\\') { s += '\\\\'; i += 2; continue }   // \\ 行内换行
      if (nx === '$') { s += '\\$'; i += 2; continue }     // \$ 字面美元符
      s += c; i++; continue
    }
    if (c === '$') {
      let end = findClosingInlineDollar(input, i + 1)
      if (end === -1) { s += '＄'; i++; continue }
      maths.push(fixMath(input.slice(i + 1, end)))
      s += `${TOK}${maths.length - 1}\u0002`
      i = end + 1
      continue
    }
    s += c; i++
  }
  let t = unwrapInlineGroups(unwrapSimpleCmdGroups(unwrapMultiGroups(s)))
  for (let pass = 0; pass < 2; pass++) {
    for (const [re, rep] of RULES) t = t.replace(re, rep)
  }
  // 记录没处理到的命令
  for (const m of t.matchAll(/\\([a-zA-Z@]+)/g)) {
    if (m[1] === 'vert') continue
    report.unknownTextCmds.set(m[1], (report.unknownTextCmds.get(m[1]) ?? 0) + 1)
  }
  t = t.replace(/[{}]/g, '')
  t = t.replace(/\u0001(\d+)\u0002/g, (_, n) => `$${maths[Number(n)]}$`)
  return t.replace(/\s+/g, ' ').trim()
}

// ---------- 输出拼装工具 ----------
function blocksToMd(blocks) {
  return blocks
    .filter((b) => b.type === 'md' && b.content.trim())
    .map((b) => b.content.trim())
    .join('\n\n')
}
function blockquote(label, md) {
  const body = md.trim()
  if (!body) return `> **${label}**`
  const lines = body.split('\n')
  const out = [`> **${label}**`, '>']
  for (const ln of lines) out.push(ln.trim() === '' ? '>' : `> ${ln}`)
  return out.join('\n')
}
// 给列表项/选项加编号前缀；首块是独立显示公式时另起一块，避免 "1. $$" 破坏公式块语法
function prefixItem(label, md) {
  if (!label) return md
  if (md.startsWith('$$')) return `${label}\n\n${md}`
  return `${label} ${md}`
}
function cleanLabel(opt) {
  if (!opt || !opt.trim()) return ''
  return convText(opt.replace(/\s+/g, ' '), 'label')
}

// ---------- 列表编号规则 ----------
function labelScheme(opt, count) {
  const o = (opt || '').replace(/\s+/g, '')
  const labels = []
  const mk = (fn) => { for (let i = 0; i < count; i++) labels.push(fn(i)) }
  const startM = /^\((\d+)\)/.exec(o)
  if (startM) {
    const start = Number(startM[1])
    mk((i) => `（${start + i}）`)
  } else if (/Alph/.test(o)) {
    mk((i) => String.fromCharCode(65 + i) + '.')
  } else if (/alph/.test(o)) {
    mk((i) => String.fromCharCode(97 + i) + '.')
  } else if (/\(i\)/.test(o) || /\\roman/.test(o)) {
    if (/\(/.test(o)) mk((i) => `（${roman(i + 1)}）`)
    else mk((i) => `${roman(i + 1)}.`)
  } else if (/arabic/.test(o)) {
    if (/\(\s*\\?arabic/.test(o) || /label=\{?\(/.test(o)) mk((i) => `（${i + 1}）`)
    else mk((i) => `${i + 1}\\.`)
  } else {
    // LaTeX enumerate 默认 1. 2. 3.；转义点号避免被 Markdown 当成有序列表
    mk((i) => `${i + 1}\\.`)
  }
  return labels
}

// ---------- 表格 ----------
function countCols(spec) {
  if (!spec) return 0
  let n = 0, i = 0
  while (i < spec.length) {
    const c = spec[i]
    if (c === '\\') { i++; continue }
    if (c === '{') {
      let d = 0, j = i
      for (; j < spec.length; j++) {
        if (spec[j] === '\\') { j++; continue }
        if (spec[j] === '{') d++
        else if (spec[j] === '}') { d--; if (d === 0) break }
      }
      i = j + 1; continue
    }
    if (/[lcrX]/.test(c)) n++
    else if (/[pmb]/.test(c)) n++
    i++
  }
  return n
}
function protectPipes(txt) {
  let out = txt.replace(/\$([^$]*)\$/g, (m, inner) => '$' + inner.replace(/(^|[^\\])\|/g, '$1\\vert ') + '$')
  out = out.replace(/(^|[^\\])\|/g, '$1\\|')
  return out
}
// 单元格原始内容里先拆掉 \multicolumn / \multirow 外壳（可能包着 minipage/enumerate）
function unwrapMultiRaw(s) {
  for (const nm of ['\\multicolumn', '\\multirow']) {
    let out = '', i = 0
    while (i < s.length) {
      if (s.startsWith(nm, i) && !/[a-zA-Z]/.test(s[i + nm.length] || '')) {
        let p = i + nm.length
        const groups = []
        for (let g = 0; g < 3; g++) {
          while (p < s.length && /\s/.test(s[p])) p++
          if (s[p] === '{') {
            const r = readGroup(s, p)
            if (r) { groups.push(r.content); p = r.end; continue }
          }
          break
        }
        if (groups.length === 3) { out += groups[2]; i = p; continue }
      }
      out += s[i]; i++
    }
    s = out
  }
  return s
}
function convertCell(raw, state, opts) {
  const blocks = convertContent(unwrapMultiRaw(raw), state, { ...opts, mode: 'cell' })
  let txt = blocksToMd(blocks).replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim()
  return protectPipes(txt)
}
function convertTabular(body, spec, state, opts) {
  let s = body
    .replace(/\\hline/g, '')
    .replace(/\\cline\s*\{[^{}]*\}/g, '')
    .replace(/\\(?:top|mid|bottom)rule\b/g, '')
    .replace(/\\addlinespace\s*(?:\[[^\]]*\])?/g, '')
    .replace(/\\renewcommand\s*\{\\arraystretch\}\s*\{[^{}]*\}/g, '')
  const rowsRaw = splitControlled(s, (str, i) => (str.startsWith('\\\\', i) ? 2 : 0))
  const rows = []
  for (const r0 of rowsRaw) {
    const r = r0.trim()
    if (!r) continue
    const cells = splitControlled(r, (str, i) => (str[i] === '&' ? 1 : 0)).map((c) => convertCell(c, state, opts))
    if (cells.every((c) => !c.trim())) continue
    rows.push(cells)
  }
  if (!rows.length) return ''
  const ncol = Math.max(1, countCols(spec), ...rows.map((r) => r.length))
  const pad = (r) => { const c = r.slice(); while (c.length < ncol) c.push(''); return c }
  if (rows.length === 1) return pad(rows[0]).join(' ')
  const head = pad(rows[0])
  const lines = [
    '| ' + head.join(' | ') + ' |',
    '| ' + Array(ncol).fill('---').join(' | ') + ' |',
    ...rows.slice(1).map((r) => '| ' + pad(r).join(' | ') + ' |'),
  ]
  return lines.join('\n')
}

// ---------- 主转换：块序列 ----------
function convertContent(src, state, opts) {
  const out = []
  let buf = ''
  const where = opts.where ?? ''
  const flush = () => {
    if (!buf.trim()) { buf = ''; return }
    const paras = buf.split(/\n[ \t]*\n+/)
    for (const raw of paras) {
      const line = raw.replace(/\s*\n\s*/g, ' ').trim()
      if (!line) continue
      const md = convText(line, where)
      if (md) out.push({ type: 'md', content: md })
    }
    buf = ''
  }
  let i = 0
  const n = src.length
  const skipWs = (pos) => { while (pos < n && /\s/.test(src[pos])) pos++; return pos }
  while (i < n) {
    const c = src[i]
    if (c === '$') {
      if (src[i + 1] === '$') {
        const end = findDollar(src, i + 2, true)
        if (end !== -1) {
          flush()
          out.push({ type: 'md', content: '$$\n' + fixMath(src.slice(i + 2, end)) + '\n$$' })
          i = end + 2; continue
        }
        report.warnings.push(`${where}: 出现未闭合的 $$，按普通文本处理`)
        buf += '$$'; i += 2; continue
      }
      const end = findDollar(src, i + 1, false)
      if (end !== -1) { buf += src.slice(i, end + 1); i = end + 1; continue }
      buf += c; i++; continue
    }
    if (c === '\\') {
      const rest = src.slice(i, i + 200)
      if (src[i + 1] === '[') {
        const e = findDisplayClose(src, i + 2, '\\]')
        if (e !== -1) {
          flush()
          out.push({ type: 'md', content: '$$\n' + fixMath(src.slice(i + 2, e)) + '\n$$' })
          i = e + 2; continue
        }
      }
      if (src[i + 1] === '(') {
        const e = findDisplayClose(src, i + 2, '\\)')
        if (e !== -1) { buf += '$' + src.slice(i + 2, e) + '$'; i = e + 2; continue }
      }
      const bm = /^\\begin\s*\{([^{}]+)\}/.exec(rest)
      if (bm) {
        flush()
        const env = bm[1]
        let p = i + bm[0].length
        let opt = '', arg = ''
        let q = skipWs(p)
        if (src[q] === '[') {
          const d = readDelimited(src, q, '[', ']')
          if (d) { opt = d.content; p = d.end; q = skipWs(p) }
        }
        if (env === 'tasks' && src[q] === '(') {
          const d = readDelimited(src, q, '(', ')')
          if (d) { p = d.end; q = skipWs(p) }
        }
        if (src[q] === '{' && (env === 'tabular' || env === 'minipage' || env === 'array')) {
          const g = readGroup(src, q)
          if (g) { arg = g.content; p = g.end }
        }
        const found = findEnvEnd(src, p, env)
        if (!found) {
          report.warnings.push(`${where}: \\begin{${env}} 未找到匹配的 \\end，已跳过该命令`)
          i += bm[0].length; continue
        }
        const body = src.slice(p, found.bodyEnd)
        const md = handleEnv(env, opt, arg, body, state, opts, out)
        if (md) out.push({ type: 'md', content: md })
        i = found.after
        continue
      }
      // 简写：\tasks(4) ... \task ...（讲义里个别章节省略了 \begin{tasks}）
      const sm = /^\\tasks(?![a-zA-Z])/.exec(rest)
      if (sm) {
        flush()
        let p = i + sm[0].length
        let q = skipWs(p)
        let opt = ''
        if (src[q] === '(') { const d = readDelimited(src, q, '(', ')'); if (d) { p = d.end; q = skipWs(p) } }
        if (src[q] === '[') { const d = readDelimited(src, q, '[', ']'); if (d) { opt = d.content; p = d.end } }
        let body
        let after
        const endIdx = src.indexOf('\\end{tasks}', p)
        if (endIdx !== -1) { body = src.slice(p, endIdx); after = endIdx + '\\end{tasks}'.length }
        else { body = src.slice(p); after = n }
        const md = handleEnv('tasks', opt, '', body, state, opts, out)
        if (md) out.push({ type: 'md', content: md })
        i = after
        continue
      }
      const hm = /^\\(section|subsection|subsubsection|paragraph)\*?/.exec(rest)
      if (hm) {
        let p = i + hm[0].length
        while (p < n && /\s/.test(src[p])) p++
        if (src[p] === '{') {
          const g = readGroup(src, p)
          if (g) {
            flush()
            const title = convText(g.content.replace(/\s*\n\s*/g, ' '), where)
            if (hm[1] === 'section') state.title = title
            else if (title) {
              if (hm[1] === 'subsection') out.push({ type: 'md', content: '## ' + title })
              else if (hm[1] === 'subsubsection') out.push({ type: 'md', content: '### ' + title })
              else out.push({ type: 'md', content: '#### ' + title })
            }
            i = g.end
            continue
          }
        }
      }
      const em = /^\\end\s*\{[^{}]+\}/.exec(rest)
      if (em) { i += em[0].length; continue }
    }
    buf += c; i++
  }
  flush()
  return out
}

function handleEnv(env, opt, arg, body, state, opts, out) {
  const where = opts.where ?? ''
  const inner = (b = body, extra = {}) => blocksToMd(convertContent(b, state, { ...opts, ...extra }))
  switch (env) {
    case 'example':
    case 'exercise': {
      const choice = /\\paren\b/.test(body)
      const prefix = opt && opt.trim() ? convText(opt.replace(/\s+/g, ' '), where) + ' ' : ''
      const stem = (prefix + inner(body, { mode: 'problem', choice })).trim()
      const problem = { kind: env, title: '', difficulty: 2, tags: [], stem, answer: '', analysis: '' }
      out.push({ type: 'problem', problem })
      state.lastProblem = problem
      return ''
    }
    case 'solution': {
      const solBlocks = convertContent(body, state, { ...opts, mode: 'solution' })
      const p = state.lastProblem
      if (!p) { report.warnings.push(`${where}: 孤立的 solution 环境已忽略`); return '' }
      const answerParts = [], analysisParts = []
      for (const b of solBlocks) {
        if (b.type !== 'md') continue
        let c = b.content.trim()
        if (!c) continue
        let m
        if ((m = /^(?:#{1,4}\s*)?(?:\*\*)?(?:【?答案】?)\s*[：:]\s*(?:\*\*)?\s*/.exec(c))) {
          answerParts.push(c.slice(m[0].length).trim()); continue
        }
        if ((m = /^(?:#{1,4}\s*)?(?:\*\*)?(?:【?(?:解析|解|分析|详解)】?)\s*[：:]\s*(?:\*\*)?\s*/.exec(c))) {
          analysisParts.push(c.slice(m[0].length).trim()); continue
        }
        analysisParts.push(c)
      }
      if (answerParts.length) p.answer = [p.answer, answerParts.join('\n\n')].filter(Boolean).join('\n\n')
      if (analysisParts.length) p.analysis = [p.analysis, analysisParts.join('\n\n')].filter(Boolean).join('\n\n')
      state.lastProblem = null
      return ''
    }
    case 'introduction': {
      const { items } = splitItems(body, 'item')
      const parts = items.map((it) => convText(it.body.replace(/\s*\n\s*/g, ' '), where)).filter(Boolean)
      return '> **本节要点**：' + parts.join(' · ')
    }
    case 'note':
      return blockquote(cleanLabel(opt) || '注意', inner())
    case 'remark':
      return blockquote(cleanLabel(opt) || '说明', inner())
    case 'proof':
      return blockquote(cleanLabel(opt) || '证明', inner())
    case 'proposition':
    case 'theorem':
    case 'corollary':
    case 'lemma':
    case 'definition': {
      const names = { proposition: '命题', theorem: '定理', corollary: '推论', lemma: '引理', definition: '定义' }
      return blockquote(cleanLabel(opt) || names[env], inner())
    }
    case 'center':
    case 'flushright':
    case 'flushleft':
    case 'figure':
    case 'table':
    case 'minipage': {
      let b = body
      let caption = ''
      const cm = /\\caption\*?\s*\{/.exec(b)
      if (cm) {
        const g = readGroup(b, cm.index + cm[0].length - 1)
        if (g) { caption = g.content; b = b.slice(0, cm.index) + b.slice(g.end) }
      }
      let md = inner(b)
      if (caption) {
        const cap = convText(caption.replace(/\s*\n\s*/g, ' '), where)
        md += (md ? '\n\n' : '') + `*${/^[图表]/.test(cap) ? cap : '图：' + cap}*`
      }
      return md
    }
    case 'tabular':
      return convertTabular(body, arg, state, opts)
    case 'tasks': {
      const { lead, items } = splitItems(body, 'task')
      const o = (opt || '').replace(/\s+/g, '')
      const isArabic = /arabic/.test(o)
      const parenArabic = /\(\s*\\?arabic/.test(o) || /label=\{?\(/.test(o)
      const labels = items.map((_, k) => {
        if (opts.mode === 'problem' && opts.choice && !isArabic) return String.fromCharCode(65 + k) + '.'
        if (isArabic && !parenArabic) return `${k + 1}\\.`
        return `（${k + 1}）`
      })
      const blocks = []
      if (lead) blocks.push(convText(lead.replace(/\s*\n\s*/g, ' '), where))
      items.forEach((it, k) => {
        const md = blocksToMd(convertContent(it.body, state, { ...opts, mode: 'option' }))
        if (md) blocks.push(prefixItem(labels[k], md))
      })
      return blocks.join('\n\n')
    }
    case 'enumerate': {
      const { lead, items } = splitItems(body, 'item')
      const labels = labelScheme(opt, items.length)
      const blocks = []
      if (lead) blocks.push(convText(lead.replace(/\s*\n\s*/g, ' '), where))
      items.forEach((it, k) => {
        const md = blocksToMd(convertContent(it.body, state, { ...opts, mode: 'listitem' }))
        if (!md) return
        const label = it.label ? convText(it.label.replace(/\s+/g, ' '), where) : labels[k]
        blocks.push(prefixItem(label, md))
      })
      return blocks.join('\n\n')
    }
    case 'itemize': {
      const { lead, items } = splitItems(body, 'item')
      const blocks = []
      if (lead) blocks.push(convText(lead.replace(/\s*\n\s*/g, ' '), where))
      for (const it of items) {
        const md = blocksToMd(convertContent(it.body, state, { ...opts, mode: 'listitem' }))
        if (!md) continue
        // md 可能含独立公式块（$$…$$），保留其换行结构
        blocks.push(md.startsWith('$$') ? '•\n\n' + md : '• ' + md)
      }
      return blocks.join('\n\n')
    }
    case 'align*':
    case 'align':
    case 'aligned':
      return '$$\n\\begin{aligned}\n' + fixMath(body) + '\n\\end{aligned}\n$$'
    case 'equation*':
    case 'equation':
    case 'gather*':
    case 'gather':
    case 'multline*':
      return '$$\n' + fixMath(body) + '\n$$'
    default:
      report.warnings.push(`${where}: 未处理环境 ${env}（已按普通正文展开）`)
      return inner()
  }
}

// ---------- 预处理：去注释 + 恢复被注释的解答 ----------
function preprocess(src) {
  const rawLines = src.split(/\r?\n/)
  const outLines = []
  let region = []
  let solBlocks = 0
  const looksLikeSolution = (content) => {
    if (/\\begin\{solution\}/.test(content)) return true
    if (/\\textbf\s*\{\s*(?:解|解析|答案|分析|解法)\s*[：:]/.test(content)) return true
    if (/\\paragraph\*?\s*\{\s*答案/.test(content)) return true
    if (/(^|\n)\s*(?:答案|解析|解)\s*[：:]/.test(content)) return true
    return false
  }
  const flushRegion = () => {
    if (!region.length) return
    const content = region.join('\n')
    if (looksLikeSolution(content)) {
      const cleaned = content.replace(/\\begin\{solution\}/g, '').replace(/\\end\{solution\}/g, '')
      outLines.push('\\begin{solution}', cleaned, '\\end{solution}')
      solBlocks++
    }
    region = []
  }
  const stripInlineComment = (line) => {
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '%' && line[i - 1] !== '\\') return line.slice(0, i)
    }
    return line
  }
  for (const line of rawLines) {
    if (/^\s*%/.test(line)) {
      region.push(line.replace(/^\s*%\s?/, ''))
      continue
    }
    if (line.trim() === '') {
      if (region.length) region.push('')
      else outLines.push('')
      continue
    }
    if (region.length) flushRegion()
    outLines.push(stripInlineComment(line))
  }
  flushRegion()
  return { text: outLines.join('\n'), solBlocks }
}

// ---------- 校验生成的 Markdown：KaTeX 编译 + 题目围栏 ----------
function validateMd(md) {
  const errs = []
  let i = 0
  while (i < md.length) {
    const c = md[i]
    if (c === '\\' && md[i + 1] === '$') { i += 2; continue }
    if (c === '$') {
      const isDisp = md[i + 1] === '$'
      let end = -1
      let j = i + (isDisp ? 2 : 1)
      while (j < md.length) {
        if (md[j] === '\\') { j += 2; continue }
        if (isDisp) { if (md[j] === '$' && md[j + 1] === '$') { end = j; break } }
        else {
          if (md[j] === '$') { end = j; break }
          if (md[j] === '\n' && md[j + 1] === '\n') break
        }
        j++
      }
      if (end === -1) { errs.push({ msg: '未闭合的 $', tex: md.slice(i, i + 60) }); i += isDisp ? 2 : 1; continue }
      const tex = md.slice(i + (isDisp ? 2 : 1), end)
      if (tex.includes('$')) { errs.push({ msg: '数学段内嵌了未处理的 $', tex: tex.slice(0, 160) }); i = end + (isDisp ? 2 : 1); continue }
      try {
        katex.renderToString(tex, { displayMode: isDisp, throwOnError: true, strict: 'ignore' })
      } catch (e) {
        errs.push({ msg: String(e.message).split('\n')[0], tex: tex.slice(0, 200) })
      }
      i = end + (isDisp ? 2 : 1)
      continue
    }
    i++
  }
  return errs
}

// ---------- 单文件转换 ----------
function convertFile(file) {
  const m = /^Chapter0(\d)_S(\d+)\.tex$/.exec(file)
  if (!m) return null
  const ch = m[1], sec = m[2]
  const raw = fs.readFileSync(path.join(TEX_DIR, file), 'utf8')
  const expectEx = (raw.match(/\\begin\{example\}/g) || []).length
  const expectPr = (raw.match(/\\begin\{exercise\}/g) || []).length
  const { text, solBlocks } = preprocess(raw)
  const state = { lastProblem: null, title: '' }
  const blocks = convertContent(text, state, { where: file, mode: 'top' })

  const chunks = []
  let nEx = 0, nPr = 0, nWithSol = 0
  for (const b of blocks) {
    if (b.type === 'md') {
      const c = b.content.trim()
      if (c) chunks.push(c)
    } else {
      const p = b.problem
      if (p.kind === 'example') nEx++; else nPr++
      const hasSol = Boolean(p.answer.trim() || p.analysis.trim())
      if (hasSol) nWithSol++
      let f = `:::problem kind="${p.kind}"\n${p.stem.trim()}\n`
      if (p.answer.trim()) f += `\n:::answer\n${p.answer.trim()}\n`
      if (p.analysis.trim()) f += `\n:::analysis\n${p.analysis.trim()}\n`
      f += '\n:::'
      chunks.push(f)
    }
  }
  const md = chunks.join('\n\n') + '\n'
  const errs = validateMd(md)
  for (const e of errs) report.katexErrors.push({ file, ...e })

  const outFile = path.join(OUT_DIR, `ch${ch}`, `s${sec}.md`)
  fs.mkdirSync(path.dirname(outFile), { recursive: true })
  fs.writeFileSync(outFile, md, 'utf8')

  return {
    file, ch, sec, title: state.title, outFile,
    examples: nEx, exercises: nPr, expectEx, expectPr,
    solBlocks, withSol: nWithSol,
    bytes: Buffer.byteLength(md, 'utf8'), katexErrors: errs.length,
    figures: new Set([...md.matchAll(/\]\(\.\/figures\/([^)]+)\)/g)].map((x) => x[1])).size,
  }
}

// ---------- 插图 PDF → PNG ----------
function buildFigures() {
  let converted = 0, skipped = 0, failed = 0
  for (const [norm, { pdfAbs, outAbs }] of report.figures) {
    if (!fs.existsSync(pdfAbs)) { report.missingFigs.push(norm + ' ← ' + pdfAbs); continue }
    try {
      if (fs.existsSync(outAbs)) {
        const pngStat = fs.statSync(outAbs)
        if (pngStat.mtimeMs >= fs.statSync(pdfAbs).mtimeMs) { skipped++; continue }
      }
      fs.mkdirSync(path.dirname(outAbs), { recursive: true })
      const prefix = outAbs.replace(/\.png$/i, '')
      const r = spawnSync('pdftoppm', ['-png', '-r', '144', '-singlefile', '-aa', 'yes', '-aaVector', 'yes', pdfAbs, prefix], { encoding: 'utf8' })
      if (r.status !== 0 || !fs.existsSync(outAbs)) {
        // 退回不带抗锯齿参数的调用
        const r2 = spawnSync('pdftoppm', ['-png', '-r', '144', '-singlefile', pdfAbs, prefix], { encoding: 'utf8' })
        if (r2.status !== 0 || !fs.existsSync(outAbs)) {
          failed++
          report.warnings.push(`插图转换失败：${pdfAbs} ${r.stderr || r2.stderr || ''}`)
          continue
        }
      }
      converted++
    } catch (e) {
      failed++
      report.warnings.push(`插图转换异常：${norm} ${e.message}`)
    }
  }
  return { converted, skipped, failed }
}

// ---------- 主流程 ----------
function main() {
  if (!fs.existsSync(TEX_DIR)) {
    console.error('找不到讲义 tex 目录：', TEX_DIR)
    process.exit(1)
  }
  const files = fs.readdirSync(TEX_DIR)
    .filter((f) => /^Chapter0\d_S\d+\.tex$/.test(f))
    .filter((f) => !ONLY || f.startsWith('Chapter0' + ONLY.slice(2) + '_'))
    .sort((a, b) => {
      const pa = /Chapter0(\d)_S(\d+)/.exec(a), pb = /Chapter0(\d)_S(\d+)/.exec(b)
      return pa[1] - pb[1] || pa[2] - pb[2]
    })
  if (ONLY) {
    // 只转单章时保留已登记的插图列表：先扫描全部文件登记插图？
    // 简化：--only 模式只转换该章引用到的插图（figures 映射由该章生成）。
  }
  let totalEx = 0, totalPr = 0, totalSol = 0, totalWithSol = 0, totalBytes = 0
  for (const f of files) {
    const r = convertFile(f)
    if (!r) continue
    report.files.push(r)
    totalEx += r.examples; totalPr += r.exercises; totalSol += r.solBlocks; totalWithSol += r.withSol; totalBytes += r.bytes
    const flag = (r.examples !== r.expectEx || r.exercises !== r.expectPr) ? `  ⚠ 题数不符(源 ${r.expectEx}/${r.expectPr})` : ''
    console.log(`${f.padEnd(18)} → ch${r.ch}/s${r.sec}.md  例${String(r.examples).padStart(3)} 练${String(r.exercises).padStart(3)} 图${String(r.figures).padStart(2)} 解析${r.withSol} katexErr:${r.katexErrors}${flag}`)
  }
  report.problemsWithoutSolution = totalEx + totalPr - totalWithSol
  report.problemsWithSolution = totalWithSol

  let figStat = { converted: 0, skipped: 0, failed: 0 }
  if (!NO_FIGURES) {
    figStat = buildFigures()
  }

  console.log('\n===== 汇总 =====')
  console.log(`章节文件：${report.files.length}  例题：${totalEx}  练习：${totalPr}  共 ${totalEx + totalPr} 题`)
  console.log(`带答案解析：${totalWithSol} 题（来自被注释的解答，共 ${totalSol} 处）  无解析：${totalEx + totalPr - totalWithSol} 题`)
  console.log(`Markdown 总量：${(totalBytes / 1024).toFixed(1)} KB`)
  console.log(`插图：登记 ${report.figures.size} 张，本次转换 ${figStat.converted}，已存在 ${figStat.skipped}，失败 ${figStat.failed}，缺源文件 ${report.missingFigs.length}`)
  if (report.missingFigs.length) console.log('缺失插图：\n  ' + report.missingFigs.slice(0, 20).join('\n  '))
  if (report.unknownTextCmds.size) {
    console.log('未处理文本命令：', [...report.unknownTextCmds.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `\\${k}:${v}`).join(' '))
  }
  const warns = [...new Set(report.warnings)]
  if (warns.length) console.log(`警告 ${warns.length} 条：\n  ` + warns.slice(0, 30).join('\n  '))
  if (report.katexErrors.length) {
    console.log(`\nKaTeX 错误 ${report.katexErrors.length} 条（前 40 条）：`)
    for (const e of report.katexErrors.slice(0, 40)) console.log(`  [${e.file}] ${e.msg} :: ${e.tex.replace(/\n/g, ' ')}`)
  }
  fs.writeFileSync(path.join(PROJ, 'tools/convert-tex/report.json'), JSON.stringify({
    files: report.files,
    unknownTextCmds: Object.fromEntries(report.unknownTextCmds),
    warnings: warns,
    katexErrors: report.katexErrors,
    missingFigs: report.missingFigs,
    figures: report.figures.size,
    figStat,
  }, null, 2), 'utf8')
}

main()
