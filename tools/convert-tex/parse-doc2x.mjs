// 解析 doc2x 导出的「方法册+习题册」tex，抽取每个「例/变式」的题干、解析、答案、反思、所属知识点
// 用法：node tools/convert-tex/parse-doc2x.mjs [doc2x根目录]
// 输出：tools/convert-tex/doc2x.json
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DOC_ROOT = process.argv[2] || process.env.DOC2X_DIR || path.join(__dirname, 'doc2x-src')

const CH_ORDER = ['0', '1', '2', '3', '4', '5']

function findTex(chapterDir) {
  const direct = fs.readdirSync(chapterDir).filter((f) => f.endsWith('.tex'))
  if (direct.length) return path.join(chapterDir, direct[0])
  const dirs = fs.readdirSync(chapterDir, { withFileTypes: true }).filter((d) => d.isDirectory())
  if (!dirs.length) return null
  for (const d of dirs) {
    const p = path.join(chapterDir, d.name)
    const tex = fs.readdirSync(p).find((f) => f.endsWith('.tex'))
    if (tex) return path.join(p, tex)
  }
  return null
}

function cleanImageRefs(s) {
  // remove includegraphics blocks (raster crops from doc2x), keep a marker so we know a figure was here
  return s
    .replace(/\\includegraphics(?:\[[^\]]*\])?\{[^}]*\}/g, ' ')
    .replace(/\\begin\{center\}\s*\\adjustbox\{[^}]*\}\{/g, '')
}

function parseChapter(tex) {
  // tokens
  const re = /\\section\*\{([^}]*)\}|【\s*例\s*(\d+)\s*】|【\s*变式([^】]*)】|解析\s*[:：]|答案\s*[:：]|【\s*反思\s*】|\\includegraphics(?:\[[^\]]*\])?\{([^}]*)\}/g
  const items = []
  let cur = null
  let field = null
  let kpLabel = null
  let lastIndex = 0
  let m
  const pushChunk = (text) => {
    if (!cur) return
    cur[field] = (cur[field] || '') + text
  }
  while ((m = re.exec(tex))) {
    const chunk = tex.slice(lastIndex, m.index)
    lastIndex = re.lastIndex
    if (cur) pushChunk(chunk)
    if (m[0].startsWith('\\section*')) {
      const title = m[1].trim()
      // flush current item
      if (cur) { cur = null; field = null }
      const km = /^知识点\s*([\d、,，\s]+)$/.exec(title)
      if (km) kpLabel = km[1].replace(/\s+/g, '')
      if (/^\d+(\.\d+)*\s/.test(title)) {
        cur = null
      }
    } else if (m[0].startsWith('【') && (m[2] || m[3] !== undefined)) {
      if (cur) { cur = null; field = null }
      cur = {
        kind: m[2] ? '例' : '变式',
        num: m[2] ? Number(m[2]) : (m[3] || '').trim(),
        kp: kpLabel || '',
        stem: '',
        analysis: '',
        answer: '',
        reflect: '',
        images: [],
      }
      // text right after marker is part of stem — handled by next chunk
      field = 'stem'
      items.push(cur)
    } else if (/^解析/.test(m[0])) {
      if (cur) field = 'analysis'
    } else if (/^答案/.test(m[0])) {
      if (cur) field = 'answer'
    } else if (m[0].includes('反思')) {
      if (cur) field = 'reflect'
    } else if (m[0].startsWith('\\includegraphics')) {
      if (cur) cur.images.push(m[1])
    }
  }
  const tail = tex.slice(lastIndex)
  if (cur) pushChunk(tail)
  for (const it of items) {
    for (const k of ['stem', 'analysis', 'answer', 'reflect']) {
      it[k] = (it[k] || '')
        .replace(/\r/g, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    }
  }
  return items
}

const root = DOC_ROOT
const chapters = {}
if (!fs.existsSync(root)) {
  console.error('doc2x root not found:', root)
  process.exit(1)
}
for (const name of fs.readdirSync(root)) {
  const dir = path.join(root, name)
  if (!fs.statSync(dir).isDirectory()) continue
  const cm = /第\s*(\d)\s*章/.exec(name)
  const ch = cm ? cm[1] : (/预备章/.test(name) ? '0' : null)
  if (ch === null) continue
  const texPath = findTex(dir)
  if (!texPath) continue
  const tex = fs.readFileSync(texPath, 'utf8')
  const items = parseChapter(tex)
  chapters[ch] = { source: name, tex: texPath, items }
}
const out = path.join(__dirname, 'doc2x.json')
fs.writeFileSync(out, JSON.stringify(chapters, null, 1))
for (const ch of CH_ORDER) {
  const c = chapters[ch]
  if (!c) continue
  const byKind = { 例: 0, 变式: 0 }
  let hasA = 0, hasJ = 0, both = 0
  for (const it of c.items) {
    byKind[it.kind]++
    if (it.answer) hasA++
    if (it.analysis) hasJ++
    if (it.answer && it.analysis) both++
  }
  console.log(`ch${ch}: ${c.items.length} items 例=${byKind.例} 变式=${byKind.变式} 答案=${hasA} 解析=${hasJ} 两者=${both}`)
}
