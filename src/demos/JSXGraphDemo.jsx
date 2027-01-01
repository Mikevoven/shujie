import { useEffect, useMemo, useRef, useState } from 'react'
import JXG from 'jsxgraph'
import katex from 'katex'

const C_CURVE = '#3b6fd4'
const C_POINT = '#e0a23c'
const C_ROOT = '#c0392b'
const C_DASH = '#b9c2d0'
const C_AXIS = '#b8c2d2'
const C_BASE = '#d4dbe6'
const C_GUIDE = '#8d9bb0'
const C_GRID = '#e6ecf6'

function toNumber(v, fallback) {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string') {
    const t = v.replace(/pi/gi, String(Math.PI)).replace(/\s/g, '')
    if (/^[0-9+\-*/().]+$/.test(t)) {
      try {
        const n = Function(`"use strict"; return (${t})`)()
        if (typeof n === 'number' && Number.isFinite(n)) return n
      } catch {
        /* ignore */
      }
    }
  }
  return fallback
}

function fmt(n, digits = 2) {
  if (!Number.isFinite(n)) return '—'
  if (Math.abs(n) < 1e-9) return '0'
  return n.toFixed(digits).replace(/\.?0+$/, '')
}

function signed(n, digits = 2) {
  const s = fmt(Math.abs(n), digits)
  return `${n < 0 ? '-' : '+'} ${s}`
}

function polyTex(a, b, c, digits = 2) {
  let out = 'y = '
  if (Math.abs(a - 1) < 1e-9) out += ''
  else if (Math.abs(a + 1) < 1e-9) out += '-'
  else out += fmt(a, digits)
  out += 'x^{2}'
  if (Math.abs(b) > 10 ** -digits) out += ` ${signed(b, digits)}x`
  if (Math.abs(c) > 10 ** -digits) out += ` ${signed(c, digits)}`
  return out
}

function crossAxes(board) {
  board.create('arrow', [[-100, 0], [100, 0]], { strokeColor: C_AXIS, strokeWidth: 1, fixed: true, highlight: false })
  board.create('arrow', [[0, -100], [0, 100]], { strokeColor: C_AXIS, strokeWidth: 1, fixed: true, highlight: false })
}

const quadratic = {
  bounds: [-7, 4, 7, -4],
  params: [
    { key: 'a', label: 'a（二次项系数）', min: -3, max: 3, step: 0.05 },
    { key: 'b', label: 'b（一次项系数）', min: -5, max: 5, step: 0.05 },
    { key: 'c', label: 'c（常数项）', min: -6, max: 6, step: 0.05 },
  ],
  initial: (block) => ({ a: toNumber(block.params?.a, 1), b: toNumber(block.params?.b, -2), c: toNumber(block.params?.c, -3) }),
  formula: (state) => polyTex(state.params.a, state.params.b, state.params.c),
  draw: (board, state) => {
    const f = (x) => {
      const p = state.current.params
      return p.a * x * x + p.b * x + p.c
    }
    board.create('functiongraph', [(x) => f(x), -6, 6], { strokeColor: C_CURVE, strokeWidth: 2.5, fixed: true })
    const axisX = () => {
      const a = state.current.params.a
      return Math.abs(a) < 0.03 ? NaN : -state.current.params.b / (2 * a)
    }
    const vertexY = () => {
      const x = axisX()
      return Number.isNaN(x) ? NaN : f(x)
    }
    board.create('line', [[() => -6, vertexY], [() => 6, vertexY]], {
      strokeColor: C_DASH,
      strokeWidth: 1.5,
      dash: 4,
      fixed: true,
      straightFirst: false,
      straightLast: false,
      highlight: false,
    })
    board.create('point', [axisX, vertexY], {
      color: C_POINT,
      size: 5,
      strokeColor: '#ffffff',
      strokeWidth: 1.5,
      fixed: true,
      name: '顶点',
      label: { position: 'top', fontSize: 12 },
      highlight: false,
    })
  },
  result: (state) => {
    const { a, b, c } = state.params
    if (Math.abs(a) < 0.03) return 'a = 0，图像为直线'
    const x = -b / (2 * a)
    const y = a * x * x + b * x + c
    return `对称轴 x = ${fmt(x)}，顶点 (${fmt(x)}, ${fmt(y)})`
  },
}

const numberLine = {
  bounds: [-6, 3.4, 6, -2],
  params: [{ key: 't', label: 't（集合 B 的边界）', min: 0, max: 3, step: 0.05 }],
  initial: (block) => ({ t: toNumber(block.params?.threshold, 1) }),
  formula: (state) => `B = \\{x \\mid x > ${fmt(state.params.t)}\\}`,
  draw: (board, state, block) => {
    const setA = String(block.params?.setA ?? '1,2')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter(Number.isFinite)
    board.create('line', [[() => state.current.params.t, 0.55], [6, 0.55]], {
      strokeColor: C_CURVE,
      strokeWidth: 5,
      fixed: true,
      straightFirst: false,
      straightLast: false,
      highlight: false,
    })
    board.create('point', [() => state.current.params.t, 0.55], {
      color: '#ffffff',
      fillColor: '#ffffff',
      size: 5,
      strokeColor: C_CURVE,
      strokeWidth: 2,
      fixed: true,
      name: 't',
      label: { position: 'top', fontSize: 12, offset: [0, 6] },
      highlight: false,
    })
    setA.forEach((x) => {
      board.create('point', [x, 0], {
        color: C_CURVE,
        fixed: true,
        name: String(x),
        label: { position: 'top', fontSize: 12 },
        highlight: false,
        visible: false,
      })
      board.create('point', [() => (x > state.current.params.t ? x : NaN), 0], {
        color: C_POINT,
        size: 6,
        strokeColor: '#ffffff',
        strokeWidth: 1.5,
        fixed: true,
        highlight: false,
        name: '',
      })
    })
  },
  result: (state, block) => {
    const setA = String(block.params?.setA ?? '1,2')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter(Number.isFinite)
      .filter((x) => x > state.params.t)
    return setA.length ? `A ∩ B = { ${setA.join(', ')} }` : 'A ∩ B = ∅'
  },
}

const trigTransform = {
  bounds: [-6.5, 3.2, 6.5, -3.2],
  params: [
    { key: 'A', label: 'A（振幅）', min: 0.5, max: 3, step: 0.05 },
    { key: 'ω', label: 'ω（角频率）', min: 0.5, max: 4, step: 0.05 },
    { key: 'φ', label: 'φ（初相）', min: -Math.PI, max: Math.PI, step: 0.01 },
  ],
  initial: (block) => ({
    A: toNumber(block.params?.A, 2),
    ω: toNumber(block.params?.omega, 2),
    φ: toNumber(block.params?.phi, Math.PI / 3),
  }),
  select: {
    label: '函数类型',
    options: [
      { value: 'sin', label: 'y = sin x（虚线）' },
      { value: 'cos', label: 'y = cos x（虚线）' },
    ],
    initial: 'sin',
  },
  formula: (state) => {
    const { A, ω, φ } = state.params
    const fn = state.select === 'cos' ? '\\cos' : '\\sin'
    const ph = Math.abs(φ) < 0.005 ? '' : ` ${φ < 0 ? '-' : '+'} ${fmt(Math.abs(φ))}`
    const wx = Math.abs(ω - 1) < 1e-9 ? 'x' : `${fmt(ω)}x`
    const coef = Math.abs(A - 1) < 1e-9 ? '' : Math.abs(A + 1) < 1e-9 ? '-' : fmt(A)
    return `y = ${coef}${fn}\\left(${wx}${ph}\\right)`
  },
  draw: (board, state) => {
    const base = (x) => (state.current.select === 'cos' ? Math.cos(x) : Math.sin(x))
    const f = (x) => {
      const p = state.current.params
      return p.A * base(p.ω * x + p.φ)
    }
    board.create('functiongraph', [(x) => base(x), -6.5, 6.5], { strokeColor: C_BASE, strokeWidth: 1.6, dash: 4, fixed: true })
    board.create('functiongraph', [(x) => f(x), -6.5, 6.5], { strokeColor: C_CURVE, strokeWidth: 2.6, fixed: true })
  },
  result: (state) => {
    const { A, ω, φ } = state.params
    return `振幅 A = ${fmt(A)}，周期 T = 2π/ω ≈ ${fmt((2 * Math.PI) / ω)}，初相 φ = ${fmt(φ)}`
  },
}

// 一元二次不等式：拖动 a、b、c 观察抛物线与 x 轴的位置关系及解集
const inequality = {
  bounds: [-6.5, 4, 6.5, -5],
  params: [
    { key: 'a', label: 'a（二次项系数）', min: -2, max: 2, step: 0.05 },
    { key: 'b', label: 'b（一次项系数）', min: -6, max: 6, step: 0.1 },
    { key: 'c', label: 'c（常数项）', min: -6, max: 6, step: 0.1 },
  ],
  initial: (block) => ({ a: toNumber(block.params?.a, 1), b: toNumber(block.params?.b, -2), c: toNumber(block.params?.c, -3) }),
  formula: (state) => `f(x) = ${polyTex(state.params.a, state.params.b, state.params.c).slice(4)}`,
  draw: (board, state) => {
    const f = (x) => {
      const p = state.current.params
      return p.a * x * x + p.b * x + p.c
    }
    board.create('functiongraph', [(x) => f(x), -6.5, 6.5], { strokeColor: C_CURVE, strokeWidth: 2.5, fixed: true })
    const roots = () => {
      const { a, b, c } = state.current.params
      if (Math.abs(a) < 0.03) return []
      const d = b * b - 4 * a * c
      if (d <= 1e-9) return []
      const s = Math.sqrt(d)
      return [(-b - s) / (2 * a), (-b + s) / (2 * a)].sort((m, n) => m - n)
    }
    board.create('point', [() => roots()[0] ?? NaN, 0], {
      color: C_ROOT,
      size: 4.5,
      strokeColor: '#ffffff',
      strokeWidth: 1.5,
      fixed: true,
      name: 'x₁',
      label: { position: 'bot', fontSize: 12, offset: [0, 8] },
      highlight: false,
    })
    board.create('point', [() => roots()[1] ?? NaN, 0], {
      color: C_ROOT,
      size: 4.5,
      strokeColor: '#ffffff',
      strokeWidth: 1.5,
      fixed: true,
      name: 'x₂',
      label: { position: 'bot', fontSize: 12, offset: [0, 8] },
      highlight: false,
    })
  },
  result: (state) => {
    const { a, b, c } = state.params
    if (Math.abs(a) < 0.03) return 'a = 0：此时不是一元二次不等式'
    const d = b * b - 4 * a * c
    const head = `Δ = ${fmt(d)}`
    if (d < -1e-9) {
      return a > 0 ? `${head} < 0：f(x) > 0 的解集为 R，f(x) < 0 的解集为 ∅` : `${head} < 0：f(x) > 0 的解集为 ∅，f(x) < 0 的解集为 R`
    }
    if (d <= 1e-9) {
      const r = fmt(-b / (2 * a))
      return a > 0
        ? `${head} = 0，x₁ = x₂ = ${r}：f(x) > 0 的解集为 {x | x ≠ ${r}}，f(x) < 0 的解集为 ∅`
        : `${head} = 0，x₁ = x₂ = ${r}：f(x) > 0 的解集为 ∅，f(x) < 0 的解集为 {x | x ≠ ${r}}`
    }
    const s = Math.sqrt(d)
    const r1 = fmt((-b - s) / (2 * a))
    const r2 = fmt((-b + s) / (2 * a))
    const gt = a > 0 ? `x < ${r1} 或 x > ${r2}` : `${r1} < x < ${r2}`
    const lt = a > 0 ? `${r1} < x < ${r2}` : `x < ${r1} 或 x > ${r2}`
    return `${head} > 0，x₁ = ${r1}，x₂ = ${r2}：f(x) > 0 的解集为 {x | ${gt}}；f(x) < 0 的解集为 {x | ${lt}}`
  },
}

// 一元二次方程根的分布：f(x) = x² + bx + c，观察两根与区间 (m, n) 的位置关系
const rootLocation = {
  bounds: [-7, 4.5, 7, -6],
  params: [
    { key: 'b', label: 'b（一次项系数）', min: -5, max: 5, step: 0.1 },
    { key: 'c', label: 'c（常数项）', min: -6, max: 6, step: 0.1 },
    { key: 'm', label: 'm（区间左端点）', min: -4, max: 2, step: 0.1 },
    { key: 'n', label: 'n（区间右端点）', min: -2, max: 5, step: 0.1 },
  ],
  initial: (block) => ({
    b: toNumber(block.params?.b, -1),
    c: toNumber(block.params?.c, -2),
    m: toNumber(block.params?.m, -0.5),
    n: toNumber(block.params?.n, 2.5),
  }),
  formula: (state) => `f(x) = x^{2} ${signed(state.params.b, 1)}x ${signed(state.params.c, 1)}`,
  draw: (board, state) => {
    const f = (x) => {
      const p = state.current.params
      return x * x + p.b * x + p.c
    }
    board.create('functiongraph', [(x) => f(x), -7, 7], { strokeColor: C_CURVE, strokeWidth: 2.5, fixed: true })

    const vLine = (key) =>
      board.create('line', [[() => state.current.params[key], -100], [() => state.current.params[key], 100]], {
        strokeColor: C_GUIDE,
        strokeWidth: 1.5,
        dash: 2,
        fixed: true,
        straightFirst: false,
        straightLast: false,
        highlight: false,
      })
    vLine('m')
    vLine('n')

    board.create('text', [() => state.current.params.m - 0.5, 4.1, 'x = m'], { strokeColor: C_GUIDE, fontSize: 12, fixed: true })
    board.create('text', [() => state.current.params.n + 0.1, 4.1, 'x = n'], { strokeColor: C_GUIDE, fontSize: 12, fixed: true })

    board.create('point', [() => state.current.params.m, () => f(state.current.params.m)], {
      color: C_POINT,
      size: 4,
      strokeColor: '#ffffff',
      strokeWidth: 1.5,
      fixed: true,
      name: 'f(m)',
      label: { position: 'right', fontSize: 11 },
      highlight: false,
    })
    board.create('point', [() => state.current.params.n, () => f(state.current.params.n)], {
      color: C_POINT,
      size: 4,
      strokeColor: '#ffffff',
      strokeWidth: 1.5,
      fixed: true,
      name: 'f(n)',
      label: { position: 'left', fontSize: 11 },
      highlight: false,
    })

    const roots = () => {
      const { b, c } = state.current.params
      const d = b * b - 4 * c
      if (d <= 1e-9) return []
      const s = Math.sqrt(d)
      return [(-b - s) / 2, (-b + s) / 2]
    }
    board.create('point', [() => roots()[0] ?? NaN, 0], {
      color: C_ROOT,
      size: 4.5,
      strokeColor: '#ffffff',
      strokeWidth: 1.5,
      fixed: true,
      name: 'x₁',
      label: { position: 'bot', fontSize: 12, offset: [0, 8] },
      highlight: false,
    })
    board.create('point', [() => roots()[1] ?? NaN, 0], {
      color: C_ROOT,
      size: 4.5,
      strokeColor: '#ffffff',
      strokeWidth: 1.5,
      fixed: true,
      name: 'x₂',
      label: { position: 'top', fontSize: 12, offset: [0, -8] },
      highlight: false,
    })
  },
  result: (state) => {
    const { b, c, m, n } = state.params
    if (m >= n) return '请调整端点，使 m < n'
    const d = b * b - 4 * c
    if (d < -1e-9) return `Δ = ${fmt(d)} < 0：方程无实根`
    if (d <= 1e-9) {
      const r = -b / 2
      return `Δ = 0，重根 x = ${fmt(r)}：${r > m && r < n ? '重根在区间 (m, n) 内' : '重根不在区间 (m, n) 内'}`
    }
    const s = Math.sqrt(d)
    const r1 = (-b - s) / 2
    const r2 = (-b + s) / 2
    const inside = (r) => r > m && r < n
    const count = (inside(r1) ? 1 : 0) + (inside(r2) ? 1 : 0)
    const verdict = ['区间 (m, n) 内没有根', '区间 (m, n) 内恰有 1 个根', '两个根都在区间 (m, n) 内'][count]
    return `Δ = ${fmt(d)} > 0，x₁ = ${fmt(r1)}，x₂ = ${fmt(r2)}；${verdict}`
  },
}

// 指数函数与对数函数互为反函数：拖动底数 a，观察两条曲线关于 y = x 对称
const expLog = {
  bounds: [-7, 3.8, 7, -3.8],
  params: [{ key: 'a', label: 'a（底数，a > 0 且 a ≠ 1）', min: 0.2, max: 4, step: 0.05 }],
  initial: (block) => ({ a: toNumber(block.params?.a, 2) }),
  formula: (state) => {
    const a = state.params.a
    if (Math.abs(a - 1) < 0.03) return `y = 1^{x} = 1 \\quad (a=1\\text{ 时不是指数函数})`
    return `y = ${fmt(a)}^{x} \\qquad y = \\log_{${fmt(a)}} x`
  },
  draw: (board, state) => {
    const a = () => state.current.params.a
    board.create('line', [[-4, -4], [4, 4]], {
      strokeColor: C_DASH,
      strokeWidth: 1.5,
      dash: 4,
      fixed: true,
      straightFirst: false,
      straightLast: false,
      highlight: false,
    })
    board.create('functiongraph', [(x) => Math.pow(a(), x), -4, 4], { strokeColor: C_CURVE, strokeWidth: 2.5, fixed: true })
    board.create('functiongraph', [(x) => (Math.abs(a() - 1) < 0.03 || x <= 0 ? NaN : Math.log(x) / Math.log(a())), 0.001, 4], {
      strokeColor: C_POINT,
      strokeWidth: 2.5,
      fixed: true,
    })
    board.create('point', [0, 1], {
      color: C_CURVE,
      size: 4,
      fixed: true,
      name: '(0, 1)',
      label: { position: 'left', fontSize: 11 },
      highlight: false,
    })
    board.create('point', [1, 0], {
      color: C_POINT,
      size: 4,
      fixed: true,
      name: '(1, 0)',
      label: { position: 'bot', fontSize: 11, offset: [0, 4] },
      highlight: false,
    })
  },
  result: (state) => {
    const a = state.params.a
    if (Math.abs(a - 1) < 0.03) return 'a = 1 时 y = 1 是常函数，不是指数函数'
    if (a > 1) return `a = ${fmt(a)} > 1：y = aˣ 与 y = logₐx 都单调递增`
    return `0 < a = ${fmt(a)} < 1：y = aˣ 与 y = logₐx 都单调递减`
  },
}

// 幂函数 y = x^α：拖动指数 α 观察第一象限内的图象变化
const power = {
  bounds: [-3, 4, 4, -3],
  params: [{ key: 'alpha', label: 'α（指数）', min: -3, max: 3, step: 0.1 }],
  initial: (block) => ({ alpha: toNumber(block.params?.alpha, 2) }),
  formula: (state) => `y = x^{${fmt(state.params.alpha, 1)}}`,
  draw: (board, state) => {
    const f = (x) => {
      const al = state.current.params.alpha
      if (x === 0 && al < 0) return NaN
      if (x < 0 && !Number.isInteger(al)) return NaN
      if (x < 0 && Math.abs(al) > 1e-9 && Math.abs(x) < 1e-9) return NaN
      return Math.pow(x, al)
    }
    board.create('functiongraph', [(x) => f(x), -3, 4], { strokeColor: C_CURVE, strokeWidth: 2.5, fixed: true })
    board.create('point', [1, 1], {
      color: C_POINT,
      size: 4.5,
      fixed: true,
      name: '(1, 1)',
      label: { position: 'top', fontSize: 11 },
      highlight: false,
    })
  },
  result: (state) => {
    const al = state.params.alpha
    if (al > 0) return `α = ${fmt(al, 1)} > 0：在 (0, +∞) 上单调递增，图象过 (0, 0)、(1, 1)`
    if (al === 0) return 'α = 0：y = x⁰ = 1（x ≠ 0）'
    return `α = ${fmt(al, 1)} < 0：在 (0, +∞) 上单调递减，图象过 (1, 1)`
  },
}

const PRESETS = {
  quadratic,
  'number-line': numberLine,
  'trig-transform': trigTransform,
  inequality,
  'root-location': rootLocation,
  'exp-log': expLog,
  power,
}

function renderFormula(tex) {
  try {
    return katex.renderToString(tex, { throwOnError: false, displayMode: false, strict: 'ignore' })
  } catch {
    return ''
  }
}

export default function JSXGraphDemo({ block }) {
  const containerRef = useRef(null)
  const boardRef = useRef(null)
  const gridRef = useRef([])
  const preset = PRESETS[block.preset] ?? quadratic
  const stateRef = useRef({ params: preset.initial(block), select: preset.select?.initial ?? '' })
  const [uiState, setUiState] = useState(stateRef.current)
  const [showGrid, setShowGrid] = useState(block.params?.grid !== false)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return undefined
    const bounds = Array.isArray(block.params?.bounds) ? block.params.bounds : preset.bounds
    const board = JXG.JSXGraph.initBoard(el, {
      boundingbox: bounds,
      axis: false,
      grid: false,
      showNavigation: false,
      showCopyright: false,
      keepAspectRatio: true,
      zoom: { wheel: false },
      pan: { enabled: false },
    })
    boardRef.current = board
    // 网格（可开关）：按整数刻度绘制，置于函数曲线与坐标轴之下
    const [xmin, ymax, xmax, ymin] = bounds
    const span = Math.max(xmax - xmin, ymax - ymin)
    const step = span > 16 ? 2 : 1
    const gridEls = []
    for (let x = Math.ceil(xmin); x <= xmax; x += step) {
      gridEls.push(
        board.create('line', [[x, ymin], [x, ymax]], {
          strokeColor: C_GRID,
          strokeWidth: 1,
          fixed: true,
          straightFirst: false,
          straightLast: false,
          highlight: false,
          layer: 0,
        }),
      )
    }
    for (let y = Math.ceil(ymin); y <= ymax; y += step) {
      gridEls.push(
        board.create('line', [[xmin, y], [xmax, y]], {
          strokeColor: C_GRID,
          strokeWidth: 1,
          fixed: true,
          straightFirst: false,
          straightLast: false,
          highlight: false,
          layer: 0,
        }),
      )
    }
    gridRef.current = gridEls
    crossAxes(board)
    preset.draw(board, stateRef, block)
    board.update()
    return () => {
      JXG.JSXGraph.freeBoard(board)
      boardRef.current = null
      gridRef.current = []
    }
  }, [block, preset])

  useEffect(() => {
    gridRef.current.forEach((el) => el.setAttribute({ visible: showGrid }))
    boardRef.current?.update()
  }, [showGrid])

  const updateParam = (key, value) => {
    const next = { ...stateRef.current, params: { ...stateRef.current.params, [key]: value } }
    stateRef.current = next
    setUiState(next)
    boardRef.current?.update()
  }

  const updateSelect = (value) => {
    const next = { ...stateRef.current, select: value }
    stateRef.current = next
    setUiState(next)
    boardRef.current?.update()
  }

  const reset = () => {
    const next = { params: preset.initial(block), select: preset.select?.initial ?? '' }
    stateRef.current = next
    setUiState(next)
    boardRef.current?.update()
  }

  const formulaHtml = useMemo(() => renderFormula(preset.formula ? preset.formula(uiState, block) : ''), [preset, uiState, block])

  return (
    <div className="d2-shell">
      <div className="d2-stage">
        <div className="d2-plot">
          <div className="d2-canvas" ref={containerRef} />
          <div className="d2-formula" aria-live="polite">
            <span className="d2-formula-tag">实时解析式</span>
            <span className="d2-formula-body" dangerouslySetInnerHTML={{ __html: formulaHtml }} />
          </div>
        </div>
        <aside className="d2-panel" aria-label="参数调节">
          <div className="d2-panel-head">
            <span className="d2-panel-title">参数调节</span>
            <div className="d2-toolbar">
              <button type="button" className={showGrid ? 'is-on' : ''} onClick={() => setShowGrid((v) => !v)} title="显示/隐藏网格">
                网格
              </button>
              <button type="button" onClick={reset} title="恢复初始参数">
                重置
              </button>
            </div>
          </div>
          <div className="d2-panel-body">
            {preset.params.map((p) => (
              <div className="d2-control" key={p.key}>
                <div className="d2-control-head">
                  <label className="d2-control-label">{p.label}</label>
                  <span className="d2-control-value">{uiState.params[p.key]?.toFixed(2) ?? '—'}</span>
                </div>
                <input
                  className="d2-range"
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={uiState.params[p.key] ?? p.min}
                  onChange={(e) => updateParam(p.key, Number(e.target.value))}
                />
              </div>
            ))}
            {preset.select && (
              <div className="d2-control d2-control-select">
                <label className="d2-control-label">{preset.select.label}</label>
                <select className="d2-select" value={uiState.select} onChange={(e) => updateSelect(e.target.value)}>
                  {preset.select.options.map((o) => (
                    <option value={o.value} key={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </aside>
      </div>
      <div className="d2-foot">
        {preset.result && <span className="d2-result">{preset.result(uiState, block)}</span>}
        <span className="d2-caption">{block.caption ?? '拖动滑块观察变化'}</span>
      </div>
    </div>
  )
}
