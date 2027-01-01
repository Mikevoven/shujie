// 把「提示思路」重写为简短的思路引导（不照抄解析步骤与答案），面向学生
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseMdProblems, serializeProblem, rebuildMd } from './md-problems.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..', '..')
const base = path.join(ROOT, 'src', 'content', 'bixiu1')

// 策略线索 → 面向学生的思路提示
const CUES = [
  [/充分不必要|必要不充分|充要条件|充分条件|必要条件/, '先理清条件之间的推出关系，再判断谁是充分、谁是必要'],
  [/全称量词|存在量词|全称|存在|否定/, '先写出命题的否定：全称改存在、存在改全称，并否定结论'],
  [/指数函数|a\^x|指数/, '借助指数函数的图象与单调性，注意底数 a 与 1 的大小关系'],
  [/对数函数|\\log|lg\b|ln\b|对数/, '借助对数函数的图象与单调性，别忘真数大于 0'],
  [/终边|弧度|扇形|弧长/, '先画出角的终边，理清角与半径、弧长的关系，弧度与角度统一'],
  [/诱导公式/, '先用诱导公式把角化到同一个角'],
  [/图象变换|平移|伸缩|左加右减/, '先写出变换前后的解析式，注意平移是对 x 本身“左加右减”'],
  [/二倍角/, '套用二倍角公式，能化成同一个三角函数就别拆'],
  [/两角和|和差角|辅助角/, '用和差角/辅助角公式化成一个三角函数再研究'],
  [/同角三角函数|\\sin\^2|\\cos\^2/, '用同角三角函数基本关系与商数关系，注意角所在象限'],
  [/分类讨论|分情况/, '按参数或取值分情况讨论，做到不重不漏'],
  [/数形结合|画出?图象|图象法|结合图象|作图/, '画出图象，用数形结合观察'],
  [/换元/, '用换元法把复杂式子化简单（注意新元的范围）'],
  [/单调性|单调递增|单调递减/, '先判断单调性，再用单调性比较或求最值'],
  [/奇偶性|偶函数|奇函数|f\(-x\)/, '先看定义域是否关于原点对称，再验证 f(−x) 与 f(x) 的关系'],
  [/周期性|对称轴|对称中心|对称性/, '利用周期性或对称性把问题化到熟悉区间'],
  [/待定系数/, '用待定系数法设出解析式，再代条件求参数'],
  [/基本不等式|均值不等式|当且仅当/, '凑成基本不等式的形式，注意“一正二定三相等”'],
  [/判别式|\\Delta|德尔塔/, '用判别式判断方程根的个数或函数零点情况'],
  [/韦达定理|根与系数|两根之和|两根之积/, '用韦达定理做整体代换，别急着解出单根'],
  [/分离参数|参变分离/, '把参数分离到一边，转化为求最值问题'],
  [/恒成立/, '把恒成立转化为最值问题：看 a ≥ f(x)max 或 a ≤ f(x)min'],
  [/列举法/, '用列举法把符合条件的元素逐项列出'],
  [/描述法/, '先看清描述法中“|”左边代表元素的含义'],
  [/互异性|带回检验|检验/, '求出结果后代回检验集合元素的互异性'],
  [/补集|交集|并集|Venn|韦恩/, '画数轴或 Venn 图理清集合之间的包含与运算关系'],
  [/值域|值域为|最值/, '先看定义域，再选择配方法、换元法或图象法'],
  [/解析式/, '设出合适形式的解析式，把条件逐条代入求参数'],
  [/零点/, '把零点问题转化为方程的根，结合图象看交点'],
  [/分段/, '分段讨论，特别检查端点处的取值与能否取等'],
  [/定义域/, '先确定定义域，一切讨论都在定义域内进行'],
  [/比较大小|大小关系/, '找中间量（如 0、1）或借助同一函数的单调性比较'],
  [/根式|双重根式/, '把根号里的式子配成完全平方，再开方'],
  [/因式分解|十字相乘/, '先尝试因式分解/十字相乘，再看式子结构'],
]

function extractProcedure(text) {
  const t = text.replace(/\$/g, '')
  const trim = (s) => s.replace(/^[，,。.；;：:、\s]+|[，,。.；;：:、\s]+$/g, '')
  const m1 = /先([^。.；，,]{2,24})[，,]?(?:然后|再)([^。.；，,]{2,24})/.exec(t)
  if (m1) {
    const a = trim(m1[1])
    const b = trim(m1[2])
    if (a && b) return `先${a}，再${b}`
  }
  const m2 = /首先([^。.；]{2,24})[。.；，,]?\s*(?:然后|其次|接着)([^。.；]{2,24})/.exec(t)
  if (m2) {
    const a = trim(m2[1])
    const b = trim(m2[2])
    if (a && b) return `先${a}，再${b}`
  }
  return ''
}

function overlap(a, b) {
  for (let i = 0; i < a.length - 1; i++) {
    if (b.includes(a.slice(i, i + 2))) return true
  }
  return false
}

function makeHint(stem, analysis) {
  const proc = extractProcedure(analysis)
  const cues = []
  for (const [re, cue] of CUES) {
    if (re.test(stem) || re.test(analysis)) {
      if (cues.includes(cue)) continue
      if (proc && overlap(proc, cue)) continue
      if (cues.some((c) => overlap(c, cue))) continue
      cues.push(cue)
    }
  }
  if (proc && proc.length <= 36) return `思路：${proc}。`
  if (cues.length >= 2) return `思路：${cues[0]}；${cues[1]}。`
  if (cues.length === 1) return `思路：${cues[0]}。`
  return '思路：先圈出已知条件与所求结论，对应到本节知识点的方法，再动笔推演并检验。'
}

let changed = 0
for (const ch of fs.readdirSync(base)) {
  const dir = path.join(base, ch)
  if (!fs.statSync(dir).isDirectory()) continue
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const p = path.join(dir, f)
    const md = fs.readFileSync(p, 'utf8')
    let touched = false
    const out = rebuildMd(md, (b) => {
      if (!b.header.includes('example')) return serializeProblem(b)
      const ana = (b.sections.analysis || []).join('\n').trim()
      if (!ana) return serializeProblem(b)
      const stem = (b.sections.stem || []).join('\n')
      const hint = makeHint(stem, ana)
      const old = (b.sections.hint || []).join('').trim()
      if (old === hint) return serializeProblem(b)
      touched = true
      return serializeProblem({ header: b.header, sections: { ...b.sections, hint: [hint] } })
    })
    if (touched) { fs.writeFileSync(p, out); changed++ }
  }
}
console.log('files updated', changed)
