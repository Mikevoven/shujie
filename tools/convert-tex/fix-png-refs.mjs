// 把 md 中的 ./figures/**.png 引用改为 .svg（图片已全部转为 SVG）
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..', '..')
const base = path.join(ROOT, 'src', 'content', 'bixiu1')
let n = 0
for (const ch of fs.readdirSync(base)) {
  const dir = path.join(base, ch)
  if (!fs.statSync(dir).isDirectory()) continue
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const p = path.join(dir, f)
    const s = fs.readFileSync(p, 'utf8')
    const t = s.replace(/(\.\/figures\/[^\s)"']+)\.png/g, '$1.svg')
    if (t !== s) { fs.writeFileSync(p, t); n++ }
  }
}
console.log('png->svg files updated:', n)
