// 把讲义插图 PDF 转成 SVG 矢量图：public/figures/chN/name.png → public/figures/chN/name.svg
// 用法：node tools/convert-tex/figures-to-svg.mjs <讲义项目根> [--force]
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..', '..')
const SRC_ROOT = process.argv[2]
const FORCE = process.argv.includes('--force')
const PDFTOCAIRO = process.env.PDFTOCAIRO || 'D:/MathSoft/texlive/2022/bin/win32/pdftocairo.exe'

// 建立 basename → PDF 路径的索引
const pdfIndex = new Map()
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p)
    else if (e.name.toLowerCase().endsWith('.pdf')) pdfIndex.set(e.name.replace(/\.pdf$/i, ''), p)
  }
}
walk(path.join(SRC_ROOT, 'images'))

const figRoot = path.join(ROOT, 'public', 'figures')
let ok = 0, miss = 0, skip = 0, bytes = 0
const misses = []
for (const ch of fs.readdirSync(figRoot)) {
  const dir = path.join(figRoot, ch)
  if (!fs.statSync(dir).isDirectory()) continue
  const pngs = fs.readdirSync(dir).filter((f) => f.endsWith('.png'))
  for (const f of pngs) {
    const base = f.replace(/\.png$/, '')
    const out = path.join(dir, `${base}.svg`)
    if (!FORCE && fs.existsSync(out) && fs.statSync(out).size > 100) { skip++; bytes += fs.statSync(out).size; continue }
    const src = pdfIndex.get(base)
    if (!src) { miss++; misses.push(`${ch}/${f}`); continue }
    try {
      // pdftocairo（旧版 poppler）无法写中文路径，先输出到纯 ASCII 临时目录再移动
      const tmpDir = path.join(os.tmpdir(), 'figsvg')
      fs.mkdirSync(tmpDir, { recursive: true })
      const tmpOut = path.join(tmpDir, 'out.svg')
      if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut)
      execFileSync(PDFTOCAIRO, ['-svg', src, tmpOut], { stdio: 'ignore' })
      let svg = fs.readFileSync(tmpOut, 'utf8')
      // 压缩：去掉多余换行/标签间空白
      svg = svg.replace(/>\s+</g, '><').replace(/\n+/g, '')
      fs.writeFileSync(out, svg)
      ok++; bytes += fs.statSync(out).size
    } catch (e) {
      miss++; misses.push(`${ch}/${f} (${String(e.message).slice(0, 60)})`)
    }
  }
}
console.log({ ok, skip, miss, totalMB: (bytes / 1048576).toFixed(1) })
if (misses.length) console.log('MISSING:', misses.slice(0, 20).join(' | '))

