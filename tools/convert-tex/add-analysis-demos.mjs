// 在适合的例题解析末尾追加 2D 交互演示（JSXGraph），幂等：已有 demo 的不重复添加
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseMdProblems, serializeProblem, rebuildMd } from './md-problems.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..', '..')
const base = path.join(ROOT, 'src', 'content', 'bixiu1')

const RULES = {
  'ch2-s3': {
    max: 2,
    test: (stem, ana) => /解集|不等式/.test(ana) && /不等式/.test(stem) && /x\^2|x\^\{2\}|二次/.test(stem + ana),
    make: () => ({
      engine: 'jsxgraph',
      preset: 'inequality',
      params: { a: 1, b: -2, c: -3 },
      caption: '拖动 a、b、c：观察抛物线开口、与 x 轴交点及不等式解集的变化',
    }),
  },
  'ch3-s6': {
    max: 2,
    test: (stem, ana) => /幂函数|x\^\{?-|\^\{?\\frac|y\s*=\s*x/.test(stem + ana) && /幂函数/.test(ana),
    make: () => ({
      engine: 'jsxgraph',
      preset: 'power',
      params: { alpha: 2 },
      caption: '拖动指数 α：比较 α > 0、α = 0、α < 0 时 y = x^α 在 (0, +∞) 上的图象与单调性',
    }),
  },
  'ch4-s2': {
    max: 2,
    test: (stem, ana) => /指数函数/.test(stem + ana) && /a\^|2\^|3\^|\\left\(\\dfrac|\\mathrm\{e\}/.test(stem),
    make: () => ({
      engine: 'jsxgraph',
      preset: 'exp-log',
      params: { a: 2 },
      caption: '拖动底数 a：观察 y = a^x 与 y = logₐx 关于 y = x 对称，以及单调性随 a 的变化',
    }),
  },
  'ch4-s4': {
    max: 2,
    test: (stem, ana) => /对数/.test(stem + ana) && /\\log|lg|ln/.test(stem),
    make: () => ({
      engine: 'jsxgraph',
      preset: 'exp-log',
      params: { a: 2 },
      caption: '拖动底数 a：对比对数函数 y = logₐx 与指数函数 y = a^x 的图象和单调性',
    }),
  },
  'ch5-s4': {
    max: 2,
    test: (stem) => /\\sin|\\cos/.test(stem) && /图象|对称|性质|单调|周期|最值/.test(stem),
    make: () => ({
      engine: 'jsxgraph',
      preset: 'trig-transform',
      params: { A: 1, omega: 1, phi: 0 },
      caption: '拖动 A、ω、φ：观察振幅、周期、初相对正弦/余弦型函数图象的影响',
    }),
  },
  'ch5-s6': {
    max: 2,
    test: (stem) => /\\sin|\\cos/.test(stem) && /图象|变换|平移|对称|周期/.test(stem),
    make: () => ({
      engine: 'jsxgraph',
      preset: 'trig-transform',
      params: { A: 1, omega: 1, phi: 0 },
      caption: '拖动 A、ω、φ：观察 y = A sin(ωx + φ) 的图象变换过程',
    }),
  },
}

let total = 0
for (const [nodeId, rule] of Object.entries(RULES)) {
  const [ch, s] = nodeId.split('-s')
  const mdPath = path.join(base, ch, `s${s}.md`)
  if (!fs.existsSync(mdPath)) continue
  const md = fs.readFileSync(mdPath, 'utf8')
  let exCount = 0
  let added = 0
  const out = rebuildMd(md, (b) => {
    if (!b.header.includes('example')) return serializeProblem(b)
    exCount++
    const stem = (b.sections.stem || []).join('\n')
    const ana = (b.sections.analysis || []).join('\n')
    if (!ana) return serializeProblem(b)
    if (ana.includes('```demo')) { added++; return serializeProblem(b) }
    if (added >= rule.max) return serializeProblem(b)
    if (!rule.test(stem, ana)) return serializeProblem(b)
    added++
    const demo = '```demo\n' + JSON.stringify(rule.make(), null, 2) + '\n```'
    return serializeProblem({ header: b.header, sections: { ...b.sections, analysis: [ana.trim() + '\n\n' + demo] } })
  })
  if (added) {
    fs.writeFileSync(mdPath, out)
    total += added
    console.log(nodeId, 'added', added)
  }
}
console.log('total demos added', total)
