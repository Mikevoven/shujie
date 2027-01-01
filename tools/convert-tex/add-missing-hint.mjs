// 为缺少「提示思路」的题目，从已有解析首句自动提取一句话提示
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseMdProblems, serializeProblem, rebuildMd } from './md-problems.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..', '..')
const base = path.join(ROOT, 'src', 'content', 'bixiu1')

function firstSentence(md, max = 90) {
  let s = md.replace(/^>\s?/gm, '').replace(/\n+/g, ' ').trim()
  if (!s) return ''
  for (let i = 0; i < Math.min(s.length, max + 40); i++) {
    if ('。；！？'.includes(s[i])) {
      const pre = s.slice(0, i + 1)
      if (((pre.match(/\$/g) || []).length) % 2 === 0) return pre
    }
  }
  const pre = s.slice(0, max)
  const ds = [...pre.matchAll(/\$/g)].map((x) => x.index)
  if (ds.length % 2 === 1) return pre.slice(0, ds[ds.length - 1]).trim() + '……'
  return pre.trim() + '……'
}

let changed = 0, added = 0
for (const ch of fs.readdirSync(base)) {
  const dir = path.join(base, ch)
  if (!fs.statSync(dir).isDirectory()) continue
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const p = path.join(dir, f)
    const md = fs.readFileSync(p, 'utf8')
    let touched = false
    const out = rebuildMd(md, (b) => {
      const hint = (b.sections.hint || []).join('').trim()
      if (hint) return serializeProblem(b)
      const ana = (b.sections.analysis || []).join('\n').trim()
      if (!ana) return serializeProblem(b)
      const h = firstSentence(ana)
      if (!h) return serializeProblem(b)
      added++; touched = true
      return serializeProblem({ header: b.header, sections: { ...b.sections, hint: [h] } })
    })
    if (touched) { fs.writeFileSync(p, out); changed++ }
  }
}
console.log('hint added', added, 'files', changed)
