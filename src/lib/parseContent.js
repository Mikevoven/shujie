// 讲义 Markdown 解析器
// 普通 Markdown 原样交给 <MathContent> 渲染（支持 $…$ / $$…$$ 与 ```demo 演示块）。
//
// 题目用自定义围栏书写：
//   :::problem kind="example" title="…" difficulty="2" tags="根式,化简"
//   题干……
//   :::hint
//   思路提示……
//   :::
//   :::answer
//   答案……
//   :::analysis
//   解析（可含 ```demo 代码块）……
//   :::
//   :::
//
// 解析结果：blocks = [{ type: 'md', content, headings } | { type: 'problem', problem }]
// 每个标题会被分配稳定锚点 id：`h-<mdBlockIndex>-<headingIndex>`，题目记录其上方最近的知识点标题，用于「回到知识点」。

const KIND_LABEL = { example: '例题', exercise: '练习' }

// 讲义导入的题目没有 title 属性：按题干特征起一个题型标题
function guessTitle(kindLabel, stem) {
  if (/（多选）/.test(stem)) return '多选题'
  if (/（\s*　*\s*）/.test(stem)) return '选择题'
  if (/_{4,}/.test(stem)) return '填空题'
  return kindLabel === '例题' ? '例题讲解' : '解答题'
}

function parseAttrs(raw) {
  const attrs = {}
  const re = /(\w+)="([^"]*)"/g
  let m
  while ((m = re.exec(raw))) attrs[m[1]] = m[2]
  return attrs
}

function collectHeadings(text) {
  const out = []
  let inFence = false
  for (const line of text.split('\n')) {
    const t = line.trim()
    if (/^```/.test(t)) { inFence = !inFence; continue }
    if (inFence) continue
    const m = /^(#{2,4})\s+(.+?)\s*$/.exec(t)
    if (m) out.push({ level: m[1].length, title: m[2] })
  }
  return out
}

export function parseNode(source, meta) {
  const lines = String(source ?? '').replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  const problems = []

  let mdBuffer = []
  let inFence = false
  let mdBlockIndex = 0
  let lastHeading = null

  let current = null // { attrs, stem:[], hint:[], answer:[], analysis:[], section }
  let counter = { example: 0, exercise: 0 }

  const flushMd = () => {
    const text = mdBuffer.join('\n').trim()
    mdBuffer = []
    if (!text) return
    const hs = collectHeadings(text)
    const headings = hs.map((h, i) => ({ ...h, id: `h-${mdBlockIndex}-${i}` }))
    if (headings.length) lastHeading = { title: headings[headings.length - 1].title, id: headings[headings.length - 1].id }
    blocks.push({ type: 'md', content: text, headings: headings.map((h) => h.id) })
    mdBlockIndex += 1
  }

  const closeProblem = () => {
    if (!current) return
    const kind = current.attrs.kind === 'exercise' ? 'exercise' : 'example'
    counter[kind] += 1
    const isExample = kind === 'example'
    const id = `${meta.nodeId}-${isExample ? 'ex' : 'pr'}${counter[kind]}`
    const stem = current.stem.join('\n').trim()
    const hint = current.hint.join('\n').trim()
    const answer = current.answer.join('\n').trim()
    const analysis = current.analysis.join('\n').trim()
    const kindLabel = KIND_LABEL[kind]
    const label = isExample ? `例 ${counter[kind]}` : `练习 ${counter[kind]}`
    const problem = {
      id,
      nodeId: meta.nodeId,
      sectionId: meta.sectionId,
      bookId: meta.bookId,
      nodeTitle: meta.nodeTitle,
      kind,
      kindLabel,
      label,
      backTo: `/section/${meta.sectionId}/${meta.bookId}/${meta.nodeId}`,
      title: current.attrs.title ?? guessTitle(kindLabel, stem),
      difficulty: Number(current.attrs.difficulty ?? 2),
      tags: current.attrs.tags ? current.attrs.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      stem,
      options: [],
      hint,
      answer,
      analysis,
      hasHint: Boolean(hint),
      hasSolution: Boolean(answer || analysis),
      knowledge: lastHeading,
      source: `${meta.nodeTitle} · ${kindLabel}`,
    }
    problems.push(problem)
    blocks.push({ type: 'problem', problem })
    current = null
  }

  const nextNonEmpty = (k) => {
    while (k < lines.length && lines[k].trim() === '') k++
    return k < lines.length ? lines[k].trim() : ''
  }

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li]
    const trimmed = line.trim()

    // 代码围栏内的内容不做任何标记识别
    if (/^```/.test(trimmed)) {
      inFence = !inFence
      if (current) current[current.section].push(line)
      else mdBuffer.push(line)
      continue
    }

    // 围栏内部：普通代码行，只要正在题目子段里就归属该子段（否则丢进 mdBuffer）
    if (inFence) {
      if (current) current[current.section].push(line)
      else mdBuffer.push(line)
      continue
    }

    if (!inFence) {
      if (/^:::problem\b/.test(trimmed)) {
        flushMd()
        current = {
          attrs: parseAttrs(trimmed.slice(':::problem'.length)),
          stem: [],
          hint: [],
          answer: [],
          analysis: [],
          section: 'stem',
        }
        continue
      }
      if (current) {
        if (/^:::hint\s*$/.test(trimmed)) { current.section = 'hint'; continue }
        if (/^:::answer\s*$/.test(trimmed)) { current.section = 'answer'; continue }
        if (/^:::analysis\s*$/.test(trimmed)) { current.section = 'analysis'; continue }
        if (/^:::\s*$/.test(trimmed)) {
          const nxt = nextNonEmpty(li + 1)
          // 子段闭合（后面紧跟别的子段或题目的闭合线）还是整题结束
          if (current.section !== 'stem' && nxt.startsWith(':::') && !nxt.startsWith(':::problem')) {
            current.section = 'stem'
            continue
          }
          closeProblem()
          continue
        }
        current[current.section].push(line)
        continue
      }
    }

    mdBuffer.push(line)
  }

  if (current) closeProblem()
  flushMd()

  return { nodeId: meta.nodeId, blocks, problems }
}
