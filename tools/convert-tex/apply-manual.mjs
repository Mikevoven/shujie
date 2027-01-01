// 手工补充的解析 / 提示 注入站内讲义
// 数据源：tools/convert-tex/manual/<nodeId>.txt，形如
//   @ex12            例题/练习序号（ex = 例题在文件中的序号，pr = 练习序号，均从 1 开始）
//   H: 提示思路（可多行，直到下一个字段）
//   A: 答案
//   S: 解析（可多行，含空行，直到下一个 @ 或文件结束）
// 用法：node tools/convert-tex/apply-manual.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseMdProblems, serializeProblem, rebuildMd } from './md-problems.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..', '..')
const MANUAL_DIR = path.join(__dirname, 'manual')
if (!fs.existsSync(MANUAL_DIR)) { console.log('no manual dir'); process.exit(0) }

function parseManual(text) {
  const entries = {}
  let cur = null
  let field = null
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const m = /^@(ex|pr)(\d+)\s*$/.exec(line.trim())
    if (m) { cur = { id: `${m[1]}${m[2]}`, H: [], A: [], S: [] }; entries[cur.id] = cur; field = null; continue }
    if (!cur) continue
    const fm = /^([HAS]):\s?(.*)$/.exec(line)
    if (fm) { field = fm[1]; if (fm[2].trim()) cur[field].push(fm[2]) }
    else if (field) cur[field].push(line)
  }
  const out = {}
  for (const [k, v] of Object.entries(entries)) {
    out[k] = { hint: v.H.join('\n').trim(), answer: v.A.join('\n').trim(), analysis: v.S.join('\n').trim() }
  }
  return out
}

let total = 0
const report = []
for (const nodeId of ['ch0-s1', 'ch0-s2', 'ch0-s3']) { /* ch0 已有解析，保留 */ }
const files = []
for (const ch of ['ch1', 'ch2', 'ch3', 'ch4', 'ch5']) {
  const dir = path.join(ROOT, 'src', 'content', 'bixiu1', ch)
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) files.push({ ch, f, nodeId: `${ch}-s${f.slice(1, -3)}` })
}
for (const { ch, f, nodeId } of files) {
  const mf = path.join(MANUAL_DIR, `${nodeId}.txt`)
  if (!fs.existsSync(mf)) continue
  const data = parseManual(fs.readFileSync(mf, 'utf8'))
  const mdPath = path.join(ROOT, 'src', 'content', 'bixiu1', ch, f)
  const md = fs.readFileSync(mdPath, 'utf8')
  const blocks = parseMdProblems(md)
  const counter = { example: 0, exercise: 0 }
  const blocksNew = blocks.map((b) => {
    const kind = /kind="(example|exercise)"/.exec(b.header)?.[1] || 'example'
    counter[kind]++
    const key = `${kind === 'example' ? 'ex' : 'pr'}${counter[kind]}`
    const add = data[key]
    if (!add) return b
    const sections = { ...b.sections }
    if (add.hint) sections.hint = [add.hint]
    if (add.answer) sections.answer = [add.answer]
    if (add.analysis) sections.analysis = [add.analysis]
    total++
    report.push(`${nodeId}:${key}`)
    return { ...b, sections }
  })
  // 重建整篇 md
  const updated = new Map()
  blocksNew.forEach((b, idx) => { if (b !== blocks[idx]) updated.set(idx, b) })
  if (updated.size) {
    let k = -1
    const result = rebuildMd(md, (blk) => {
      k++
      return serializeProblem(updated.get(k) || blk)
    })
    fs.writeFileSync(mdPath, result)
  }
}
console.log('applied', total, report.join(' '))
