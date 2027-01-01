// 校验全部 bixiu1 md：块结构完整（无粘连 / 块数=头数），并统计覆盖情况
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseMdProblems } from './md-problems.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..', '..')
const base = path.join(ROOT, 'src', 'content', 'bixiu1')
const warn = []
let total = 0
for (const ch of fs.readdirSync(base)) {
  const dir = path.join(base, ch)
  if (!fs.statSync(dir).isDirectory()) continue
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const p = path.join(dir, f)
    const t = fs.readFileSync(p, 'utf8')
    const headers = (t.match(/^:::problem/gm) || []).length
    const blocks = parseMdProblems(t)
    const glued = /[^\n]:::problem/.test(t) || /:::[^\n]/.test(t)
    const png = /\.png\)/.test(t)
    total += blocks.length
    if (headers !== blocks.length || glued || png) warn.push(`${ch}/${f} headers=${headers} blocks=${blocks.length} glued=${glued} png=${png}`)
    for (const b of blocks) {
      const inner = JSON.stringify(b.sections).match(/:::problem/g)
      if (inner) warn.push(`${ch}/${f} block@${b.start} contains problem marker`)
    }
  }
}
console.log('total problems', total)
console.log(warn.length ? 'WARN\n' + warn.join('\n') : 'OK: all md structures valid')
