// 第二轮：把对齐阶段漏掉、但 doc2x 里确有官方解析/答案的例题补注进讲义
// 用法：node tools/convert-tex/inject-doc-more.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { doc2xToMd } from './doc2x-md.mjs'
import { parseMdProblems, serializeProblem, rebuildMd } from './md-problems.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..', '..')
const doc = JSON.parse(fs.readFileSync(path.join(__dirname, 'doc2x.json'), 'utf8'))

// nodeId#ex序号 → [章号, doc2x items 下标]
const MAP = {
  'ch3-s2#8': ['3', 24], 'ch3-s2#17': ['3', 33], 'ch3-s2#19': ['3', 35], 'ch3-s2#20': ['3', 36],
  'ch3-s4#4': ['3', 80], 'ch3-s4#10': ['3', 86], 'ch3-s4#11': ['3', 87], 'ch3-s4#13': ['3', 89],
  'ch3-s6#9': ['3', 125],
  'ch4-s2#7': ['4', 17],
  'ch4-s3#15': ['4', 45], 'ch4-s3#16': ['4', 46],
  'ch4-s4#10': ['4', 59], 'ch4-s4#11': ['4', 60], 'ch4-s4#12': ['4', 61],
  'ch4-s5#3': ['4', 77],
  'ch4-s6#2': ['4', 86], 'ch4-s6#5': ['4', 89],
  'ch5-s1#4': ['5', 15], 'ch5-s1#7': ['5', 18],
  'ch5-s2#6': ['5', 32], 'ch5-s2#19': ['5', 45], 'ch5-s2#23': ['5', 49], 'ch5-s2#24': ['5', 50],
  'ch5-s5#5': ['5', 91], 'ch5-s6#5': ['5', 106], 'ch5-s6#9': ['5', 118], 'ch5-s6#13': ['5', 131],
  'ch5-s7#5': ['5', 141], 'ch5-s7#9': ['5', 147], 'ch5-s8#5': ['5', 154],
}

function inlineSolution(stem) {
  const m = /(?:^|[\s。；.])((?:解法|证法)\s*\d*\s*[:：]|(?:解|证明|证)\s*[:：])/.exec(stem)
  if (!m) return ''
  return stem.slice(m.index + (m[0].length - m[1].length)).replace(/^(?:解法|证法)\s*\d*\s*[:：]|^(?:解|证明|证)\s*[:：]/, '').trim()
}

function safeSentence(md, max) {
  let s = md.trim()
  if (s.length <= max) return s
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

let applied = []
for (const [key, [ch, idx]] of Object.entries(MAP)) {
  const [nodeId, exStr] = key.split('#')
  const chDir = `ch${ch}`
  const sNum = nodeId.split('-s')[1]
  const mdPath = path.join(ROOT, 'src', 'content', 'bixiu1', chDir, `s${sNum}.md`)
  let md = fs.readFileSync(mdPath, 'utf8')
  const it = doc[ch].items[idx]
  const ans = doc2xToMd(it.answer || '')
  let ana = doc2xToMd(it.analysis || '')
  if (!ana) ana = doc2xToMd(inlineSolution(it.stem))
  const ref = doc2xToMd(it.reflect || '')
  let body = ana
  if (ref && body) body += '\n\n> **方法总结**\n>\n> ' + ref.replace(/\n/g, '\n> ')
  else if (ref) body = '> **方法总结**\n>\n> ' + ref.replace(/\n/g, '\n> ')
  if (!ans && !body) { console.log('skip empty', key); continue }
  const hint = ref ? safeSentence(ref, 90) : safeSentence(body.replace(/> \*\*方法总结\*\*[\s\S]*/, ''), 90)
  const blocks = parseMdProblems(md)
  let exCount = 0, target = -1
  blocks.forEach((b, bi) => { if (b.header.includes('example')) { exCount++; if (exCount === Number(exStr)) target = bi } })
  if (target < 0) { console.log('target not found', key); continue }
  const baseSections = blocks[target].sections
  const sections = { ...baseSections }
  if (hint) sections.hint = [hint]
  if (ans) sections.answer = [ans]
  if (body) sections.analysis = [body]
  let k = -1
  const result = rebuildMd(md, (blk) => {
    k++
    if (k !== target) return serializeProblem(blk)
    return serializeProblem({ header: blk.header, sections: { ...baseSections, ...sections } })
  })
  fs.writeFileSync(mdPath, result)
  applied.push(key)
}
console.log('applied', applied.length, applied.join(' '))
