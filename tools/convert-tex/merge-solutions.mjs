// 把 doc2x 方法册的官方「答案 + 解析 + 反思」注入站内讲义 Markdown 的例题块，并生成「思路提示」
// 用法：node tools/convert-tex/merge-solutions.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { doc2xToMd, splitEmbeddedSolution } from './doc2x-md.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..', '..')
const doc = JSON.parse(fs.readFileSync(path.join(__dirname, 'doc2x.json'), 'utf8'))
const align = JSON.parse(fs.readFileSync(path.join(__dirname, 'align.json'), 'utf8'))

function safeSentence(md, max) {
  let s = md.trim()
  if (s.length <= max) return s
  // 只在句子结尾截断，且不切断 $…$ 数学
  let cut = -1
  for (let i = 0; i < Math.min(s.length, max + 40); i++) {
    if ('。；！？'.includes(s[i])) {
      const pre = s.slice(0, i + 1)
      if (((pre.match(/\$/g) || []).length) % 2 === 0) { cut = i + 1; break }
    }
  }
  if (cut < 0) {
    // 没有合适句号，取到最后一个完整的 $…$ 之前
    const pre = s.slice(0, max)
    const dollars = [...pre.matchAll(/\$/g)].map((m) => m.index)
    if (dollars.length % 2 === 1) return pre.slice(0, dollars[dollars.length - 1]).trim() + '……'
    return pre.trim() + '……'
  }
  return s.slice(0, cut)
}

function buildFromDoc(it) {
  const ans = doc2xToMd(it.answer || '')
  let ana = doc2xToMd(it.analysis || '')
  if (!ana) {
    const sp = splitEmbeddedSolution(it.stem)
    if (sp) ana = doc2xToMd(sp.solution)
  }
  const ref = doc2xToMd(it.reflect || '')
  let body = ana
  if (ref) body += `\n\n> **方法总结**\n>\n> ` + ref.replace(/\n/g, '\n> ')
  let hint = ''
  if (ref) hint = safeSentence(ref, 90)
  else if (ana) hint = safeSentence(ana, 90)
  return { ans, body, hint }
}

const stats = { files: 0, injected: 0, withHint: 0, withAns: 0, withAna: 0 }

for (const chDir of ['ch1', 'ch2', 'ch3', 'ch4', 'ch5']) {
  const dir = path.join(ROOT, 'src', 'content', 'bixiu1', chDir)
  const chNum = chDir.slice(2)
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const key = `ch${chNum}-s${f.slice(1, -3)}`
    const recs = align[key] || []
    const fp = path.join(dir, f)
    let md = fs.readFileSync(fp, 'utf8')
    let exIdx = -1
    md = md.replace(/:::problem kind="(example|exercise)"[^\n]*\n[\s\S]*?\n:::/g, (block, kind) => {
      if (kind !== 'example') return block
      exIdx++
      const rec = recs.find((r) => r.exIndex === exIdx)
      if (!rec || rec.docIndex < 0) return block
      const it = doc[chNum].items[rec.docIndex]
      if (!it) return block
      // 题干 = 去掉已有的 hint/answer/analysis 段
      const lines = block.split('\n')
      const stemLines = []
      let skipping = false
      for (let i = 1; i < lines.length - 1; i++) {
        const L = lines[i].trim()
        if (/^:::(hint|answer|analysis)\s*$/.test(L)) { skipping = true; continue }
        if (/^:::\s*$/.test(L) && skipping) { break }
        if (!skipping) stemLines.push(lines[i])
      }
      const stem = stemLines.join('\n').trim()
      const { ans, body, hint } = buildFromDoc(it)
      if (!ans && !body) return block
      const parts = [block.split('\n')[0], stem]
      if (hint) { parts.push('', ':::hint', hint, ':::') ; stats.withHint++ }
      if (ans) { parts.push(':::answer', ans, ':::') ; stats.withAns++ }
      if (body) { parts.push(':::analysis', body, ':::') ; stats.withAna++ }
      parts.push(':::')
      stats.injected++
      return parts.join('\n')
    })
    fs.writeFileSync(fp, md)
    stats.files++
  }
}
console.log(stats)
