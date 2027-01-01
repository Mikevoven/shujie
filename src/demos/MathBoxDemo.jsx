import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

const C_SURFACE = 0x9fb4dc
const C_SLICE_A = 0xc00040
const C_SLICE_B = 0x0080f0
const C_ACCENT = 0xe0a23c
const C_AXIS = 0x6b7a90
const C_GRID = 0xdfe5ee
const SEGMENTS = 64
const SCALE_XY = 0.2
const SCALE_Z = 0.2

const CONE_VIEWS = [
  { label: '等轴测', position: [2.2, 1.8, 3], lookAt: [0, 0.5, 0] },
  { label: '俯视', position: [0.01, 3.5, 0.01], lookAt: [0, 0, 0] },
  { label: '正视', position: [0, 0.7, 3], lookAt: [0, 0.5, 0] },
]

const SURFACE_VIEWS = [
  { label: '等轴测', position: [2.2, 1.8, 3], lookAt: [0, 0.5, 0] },
  { label: '俯视', position: [0.01, 3.5, 0.01], lookAt: [0, 0, 0] },
  { label: '正视', position: [0, 0.7, 3], lookAt: [0, 0.5, 0] },
]

function coneHeight(p) {
  return Math.sqrt(Math.max(0.01, p.l * p.l - p.r * p.r))
}

function disposeGroup(group) {
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose()
    const m = obj.material
    if (Array.isArray(m)) m.forEach((x) => x.dispose())
    else if (m) m.dispose()
  })
  group.clear()
}

function gridWireframe(cols, rows, fn, color, opacity) {
  const pts = []
  const push = (a, b) => pts.push(a.x, a.y, a.z, b.x, b.y, b.z)
  for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols - 1; c += 1) push(fn(c, r), fn(c + 1, r))
  for (let c = 0; c < cols; c += 1) for (let r = 0; r < rows - 1; r += 1) push(fn(c, r), fn(c, r + 1))
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pts, 3))
  return new LineSegments(geo, new LineBasicMaterial({ color, transparent: true, opacity }))
}

function surfaceFill(cols, rows, fn, color, opacity) {
  const pos = []
  const idx = []
  for (let r = 0; r < rows; r += 1)
    for (let c = 0; c < cols; c += 1) {
      const p = fn(c, r)
      pos.push(p.x, p.y, p.z)
    }
  for (let r = 0; r < rows - 1; r += 1)
    for (let c = 0; c < cols - 1; c += 1) {
      const a = r * cols + c
      const b = a + 1
      const d = a + cols
      const e = d + 1
      idx.push(a, b, e, a, e, d)
    }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return new Mesh(geo, new MeshBasicMaterial({ color, transparent: true, opacity, side: DoubleSide, depthWrite: false }))
}

function polyline(points, color, opacity = 1) {
  const geo = new BufferGeometry().setFromPoints(points)
  return new Line(geo, new LineBasicMaterial({ color, transparent: true, opacity }))
}

function marker(pos, color, r = 0.05) {
  const mesh = new Mesh(new SphereGeometry(r, 12, 12), new MeshBasicMaterial({ color }))
  mesh.position.copy(pos)
  return mesh
}

function addAxes(group, range) {
  const [[x0, x1], [y0, y1], [z0, z1]] = range
  group.add(polyline([new Vector3(x0, 0, 0), new Vector3(x1, 0, 0)], C_AXIS, 0.9))
  group.add(polyline([new Vector3(0, y0, 0), new Vector3(0, y1, 0)], C_AXIS, 0.9))
  group.add(polyline([new Vector3(0, 0, z0), new Vector3(0, 0, z1)], C_AXIS, 0.9))
  const pts = []
  for (let i = 0; i <= 8; i += 1) {
    const x = x0 + ((x1 - x0) * i) / 8
    const z = z0 + ((z1 - z0) * i) / 8
    pts.push(x, 0, z0, x, 0, z1)
    pts.push(x0, 0, z, x1, 0, z)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pts, 3))
  group.add(new LineSegments(geo, new LineBasicMaterial({ color: C_GRID })))
}

function buildCone(group, getParams) {
  const cols = SEGMENTS
  const rows = 26
  const radius = getParams().r
  const h = coneHeight(getParams())
  const lateral = (c, r) => {
    const theta = (c / 63) * Math.PI * 2
    const t = r / 25
    const rad = radius * t * SCALE_XY
    return new Vector3(rad * Math.cos(theta), h * (1 - t) * SCALE_Z, rad * Math.sin(theta))
  }
  group.add(surfaceFill(cols, rows, lateral, C_SURFACE, 0.34))
  group.add(gridWireframe(cols, rows, lateral, C_SURFACE, 0.85))
  const base = (c, r) => {
    const theta = (c / 63) * Math.PI * 2
    const rad = (r / 25) * radius * SCALE_XY
    return new Vector3(rad * Math.cos(theta), 0, rad * Math.sin(theta))
  }
  group.add(surfaceFill(cols, rows, base, C_SURFACE, 0.18))
  group.add(gridWireframe(cols, rows, base, C_SURFACE, 0.45))
  group.add(polyline([new Vector3(0, 0, 0), new Vector3(0, h * SCALE_Z, 0)], C_SLICE_B))
  group.add(polyline([new Vector3(radius * SCALE_XY, 0, 0), new Vector3(0, h * SCALE_Z, 0)], C_SLICE_A))
  group.add(polyline([new Vector3(0, 0, 0), new Vector3(radius * SCALE_XY, 0, 0)], C_ACCENT))
  group.add(marker(new Vector3(0, h * SCALE_Z, 0), C_ACCENT))
  group.add(marker(new Vector3(0, 0, 0), C_ACCENT))
  group.add(marker(new Vector3(radius * SCALE_XY, 0, 0), C_ACCENT))
}

function buildParaboloid(group, getParams) {
  const cols = SEGMENTS
  const a = getParams().a
  const level = getParams().level
  const surf = (c, r) => {
    const x = -4 + (8 * c) / 63
    const z = -4 + (8 * r) / 63
    const y = ((a * (x * x + z * z)) / 4) * SCALE_Z
    return new Vector3(x * SCALE_XY, y, z * SCALE_XY)
  }
  group.add(surfaceFill(cols, cols, surf, C_SURFACE, 0.3))
  group.add(gridWireframe(cols, cols, surf, C_SURFACE, 0.8))
  const rad = Math.sqrt((4 * level) / Math.max(0.01, a))
  const circle = []
  for (let i = 0; i < SEGMENTS; i += 1) {
    const t = (i / 63) * Math.PI * 2
    circle.push(new Vector3(rad * SCALE_XY * Math.cos(t), level * SCALE_Z, rad * SCALE_XY * Math.sin(t)))
  }
  group.add(polyline(circle, C_SLICE_A))
  group.add(polyline([new Vector3(0, 0, 0), new Vector3(0, 9 * SCALE_Z, 0)], C_SLICE_B))
  group.add(marker(new Vector3(0, 0, 0), C_ACCENT))
  group.add(marker(new Vector3(0, level * SCALE_Z, 0), C_ACCENT))
}

const PRESETS = {
  cone: {
    label: '圆锥 · 底面半径与母线',
    initial: (block) => ({ r: Number(block.params?.r ?? 3), l: Number(block.params?.l ?? 5), a: 1, level: 4 }),
    controls: [
      { key: 'r', label: '底面半径 r', min: 1, max: 4.5, step: 0.1 },
      { key: 'l', label: '母线长 l', min: 2, max: 7, step: 0.1 },
    ],
    range: [
      [-2, 2],
      [-1, 2.5],
      [-2, 2],
    ],
    views: CONE_VIEWS,
    build: buildCone,
    summary: (p) => `h = ${coneHeight(p).toFixed(2)}   V = ${((Math.PI * p.r * p.r * coneHeight(p)) / 3).toFixed(2)}π`,
    detail: (p) => `r = ${p.r.toFixed(2)} · l = ${p.l.toFixed(2)} · h = ${coneHeight(p).toFixed(2)}`,
  },
  paraboloid: {
    label: '旋转抛物面 · 水平截痕',
    initial: (block) => ({ r: 3, l: 5, a: Number(block.params?.a ?? 1), level: Number(block.params?.level ?? 4) }),
    controls: [
      { key: 'a', label: '开口系数 a', min: 0.2, max: 2, step: 0.05 },
      { key: 'level', label: '截痕高度 z₀', min: 1, max: 6, step: 0.1 },
    ],
    range: [
      [-2, 2],
      [-1, 2.5],
      [-2, 2],
    ],
    views: SURFACE_VIEWS,
    build: buildParaboloid,
    summary: (p) => `z = ${p.a.toFixed(2)}(x²+y²)/4`,
    detail: (p) => `截痕 z₀ = ${p.level.toFixed(2)} · 半径 = ${Math.sqrt((4 * p.level) / Math.max(0.01, p.a)).toFixed(2)}`,
  },
}

export default function MathBoxDemo({ block }) {
  const preset = PRESETS[block.preset] ?? PRESETS.cone
  const initial = useMemo(() => preset.initial(block), [preset, block])
  const paramsRef = useRef(initial)
  const [uiParams, setUiParams] = useState(initial)
  const containerRef = useRef(null)
  const rebuildRef = useRef(null)
  const apiRef = useRef(null)
  const [view, setView] = useState(0)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return undefined
    let renderer = null
    let resizeObserver = null
    let controls = null
    let raf = 0
    try {
      const scene = new Scene()
      scene.background = new Color(0xffffff)
      const camera = new PerspectiveCamera(45, 1, 0.1, 100)
      const firstView = preset.views[0]
      camera.position.set(...firstView.position)
      renderer = new WebGLRenderer({ antialias: true, alpha: false })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.outputColorSpace = SRGBColorSpace
      el.appendChild(renderer.domElement)
      controls = new OrbitControls(camera, renderer.domElement)
      controls.enableDamping = true
      controls.dampingFactor = 0.08
      controls.rotateSpeed = 0.75
      controls.zoomSpeed = 0.8
      controls.minDistance = 1.5
      controls.maxDistance = 12
      controls.target.set(...firstView.lookAt)
      controls.update()

      const axes = new Group()
      addAxes(axes, preset.range)
      scene.add(axes)
      const content = new Group()
      scene.add(content)

      const rebuild = () => {
        disposeGroup(content)
        preset.build(content, () => paramsRef.current)
      }
      rebuild()
      rebuildRef.current = rebuild
      apiRef.current = { camera, controls }

      const resize = () => {
        const w = el.clientWidth || 1
        const h = el.clientHeight || 1
        renderer.setSize(w, h, false)
        renderer.domElement.style.width = '100%'
        renderer.domElement.style.height = '100%'
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      }
      resize()
      resizeObserver = new ResizeObserver(resize)
      resizeObserver.observe(el)

      const tick = () => {
        raf = requestAnimationFrame(tick)
        controls.update()
        renderer.render(scene, camera)
      }
      tick()
    } catch (err) {
      renderer?.dispose()
      if (renderer?.domElement?.parentNode === el) el.removeChild(renderer.domElement)
      apiRef.current = null
      rebuildRef.current = null
      el.innerHTML = ''
      const box = document.createElement('div')
      box.className = 'demo-3d-error'
      box.textContent = `3D 演示初始化失败：${err instanceof Error ? err.message : String(err)}`
      el.appendChild(box)
      return undefined
    }
    return () => {
      cancelAnimationFrame(raf)
      resizeObserver?.disconnect()
      rebuildRef.current = null
      apiRef.current = null
      controls?.dispose()
      renderer?.dispose()
      if (renderer?.domElement?.parentNode === el) el.removeChild(renderer.domElement)
      el.innerHTML = ''
    }
  }, [preset])

  const updateParam = (key, value) => {
    const next = { ...paramsRef.current, [key]: value }
    paramsRef.current = next
    setUiParams(next)
    rebuildRef.current?.()
  }

  const switchView = (index) => {
    setView(index)
    const api = apiRef.current
    if (!api) return
    const v = preset.views[index]
    api.camera.position.set(...v.position)
    api.controls.target.set(...v.lookAt)
    api.controls.update()
  }

  return (
    <div className="demo-live">
      <div className="demo-live-head">
        <span className="demo-tag">3D · MATHBOX</span>
        <span className="demo-title">{preset.label}</span>
        <span className="demo-hint">拖拽旋转 · 滚轮缩放 · 按钮切换视角</span>
      </div>
      <div className="mathbox-board" ref={containerRef} />
      <div className="demo-controls">
        <div className="demo-control-grid">
          {preset.controls.map((c) => (
            <label className="demo-control" key={c.key}>
              <span className="demo-control-label">{c.label}</span>
              <span className="demo-control-row">
                <input
                  className="demo-range"
                  type="range"
                  min={c.min}
                  max={c.max}
                  step={c.step}
                  value={uiParams[c.key]}
                  onChange={(e) => updateParam(c.key, Number(e.target.value))}
                />
                <output className="demo-control-value">{uiParams[c.key].toFixed(2)}</output>
              </span>
            </label>
          ))}
        </div>
        <div className="demo-view-switch" role="group" aria-label="视角切换">
          {preset.views.map((v, i) => (
            <button type="button" className={i === view ? 'active' : ''} onClick={() => switchView(i)} key={v.label}>
              {v.label}
            </button>
          ))}
        </div>
      </div>
      <div className="demo-foot-row">
        <span className="demo-formula">{preset.summary(uiParams)}</span>
        <span className="demo-detail">{preset.detail(uiParams)}</span>
      </div>
    </div>
  )
}
