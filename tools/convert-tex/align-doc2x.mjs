// 把 doc2x 方法册的「例/变式」（含解析、答案）按题干相似度对齐到讲义整章的例题序列（保序动态规划）
// 用法：node tools/convert-tex/align-doc2x.mjs
// 输出：tools/convert-tex/align.json  { "ch1-s1": [ {exIndex, docIndex, score} ] }
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..', '..')

function norm(s) {
  return s
    .replace(/\\[a-zA-Z]+\*?/g, ' ')
    .replace(/[\\{}$^_&]/g, ' ')
    .replace(/[\s~，。、；：:,.!?！？（）()【】\[\]"'“”‘’—\-+=<>|·\u3000；;]/g, '')
    .toLowerCase()
}

function bigrams(s) {
  const m = new Map()
  for (let i = 0; i < s.length - 1; i++) {
    const g = s.slice(i, i + 2)
    m.set(g, (m.get(g) || 0) + 1)
  }
  return m
}

function dice(a, b) {
  if (!a || !b) return 0
  const A = bigrams(a), B = bigrams(b)
  let inter = 0, na = 0, nb = 0
  for (const v of A.values()) na += v
  for (const v of B.values()) nb += v
  for (const [g, v] of A) if (B.has(g)) inter += Math.min(v, B.get(g))
  return (2 * inter) / (na + nb)
}

function extractExamples(md) {
  const out = []
  const re = /:::problem kind="example"[^\n]*\n([\s\S]*?)\n:::/g
  let m
  while ((m = re.exec(md))) {
    let stem = m[1]
    const cut = stem.search(/:::(answer|hint|analysis)/)
    if (cut >= 0) stem = stem.slice(0, cut)
    out.push(stem.trim())
  }
  return out
}

function docStem(it) {
  // 变式的解答常内嵌在题干里（"解:" / "证明:"），匹配时只取前一半
  const m = /\n\s*(解|证明|解析)\s*[:：]/.exec(it.stem)
  return m ? it.stem.slice(0, m.index) : it.stem
}

const doc = JSON.parse(fs.readFileSync(path.join(__dirname, 'doc2x.json'), 'utf8'))
const TH = 0.3
const result = {}
let totalEx = 0, totalMatch = 0
for (const ch of ['0', '1', '2', '3', '4', '5']) {
  if (!doc[ch]) continue
  const items = doc[ch].items
  const srcDir = path.join(ROOT, 'src', 'content', 'bixiu1', `ch${ch}`)
  if (!fs.existsSync(srcDir)) continue
  const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.md')).sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1)))
  const exList = []
  const keys = []
  for (const f of files) {
    const md = fs.readFileSync(path.join(srcDir, f), 'utf8')
    const key = `ch${ch}-s${f.slice(1, -3)}`
    const exs = extractExamples(md)
    exs.forEach((stem, i) => { exList.push({ key, i, stem }); })
    keys.push(key)
  }
  const n = exList.length, m = items.length
  const dn = items.map((it) => norm(docStem(it)).slice(0, 120))
  const en = exList.map((e) => norm(e.stem).slice(0, 120))
  const S = Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => dice(en[i], dn[j])))
  // DP: dp[i][j] = best score using first i examples and first j doc items
  const dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1))
  const bt = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1)) // 1 skip example, 2 skip doc, 3 match
  for (let i = 1; i <= n; i++) { dp[i][0] = 0; bt[i][0] = 1 }
  for (let j = 1; j <= m; j++) { dp[0][j] = 0; bt[0][j] = 2 }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      let best = dp[i - 1][j], b = 1
      if (dp[i][j - 1] > best) { best = dp[i][j - 1]; b = 2 }
      const s = S[i - 1][j - 1]
      const gain = s >= TH ? s - TH + 0.001 : -1
      if (gain > 0 && dp[i - 1][j - 1] + gain > best) { best = dp[i - 1][j - 1] + gain; b = 3 }
      dp[i][j] = best; bt[i][j] = b
    }
  }
  // backtrack
  const pairs = new Map()
  let i = n, j = m
  while (i > 0 && j > 0) {
    const b = bt[i][j]
    if (b === 3) { pairs.set(i - 1, { docIndex: j - 1, score: Number(S[i - 1][j - 1].toFixed(3)) }); i--; j-- }
    else if (b === 1) i--
    else j--
  }
  for (const k of keys) result[k] = []
  exList.forEach((e, idx) => {
    const p = pairs.get(idx)
    result[e.key].push({ exIndex: e.i, docIndex: p ? p.docIndex : -1, score: p ? p.score : 0 })
    totalEx++
    if (p) totalMatch++
  })
}
fs.writeFileSync(path.join(__dirname, 'align.json'), JSON.stringify(result, null, 1))
const byCh = {}
for (const [k, arr] of Object.entries(result)) {
  const ch = k.split('-')[0]
  byCh[ch] = byCh[ch] || { n: 0, ok: 0, unmatched: [] }
  for (const r of arr) {
    byCh[ch].n++
    if (r.docIndex >= 0) byCh[ch].ok++
    else byCh[ch].unmatched.push(`${k}#${r.exIndex + 1}`)
  }
}
for (const [ch, s] of Object.entries(byCh)) console.log(ch, 'total', s.n, 'matched', s.ok, 'unmatched:', s.unmatched.join(' '))
console.log('ALL', totalEx, totalMatch)
