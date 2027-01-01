import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  HalfFloatType,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

const MODE_LABEL = { circum: '外接球', inscribed: '内切球', edge: '棱切球' }
const VIEW_LABEL = { iso: '等轴测', front: '正视', top: '俯视', diag: '体对角线' }
const VIEW_POS = {
  iso: [3.6, 2.7, 4.2],
  front: [0, 0.01, 6],
  top: [0.01, 6, 0.01],
  diag: [3.6, 3.6, 3.6],
}
const SCALE = 0.5
const C_FACE = 0x4fd8cc
const C_EDGE = 0x7fe4df
const C_VERTEX = 0xd8fff9
const C_BODY_DIAG = 0x5fb8bf
const C_RADIUS = 0xffcf7a
const C_SPHERE = 0x63d6cf
const C_SECTION = 0xffcf7a

function radiusOf(p) {
  if (p.mode === 'inscribed') return p.a / 2
  if (p.mode === 'edge') return (Math.SQRT2 * p.a) / 2
  return (Math.sqrt(3) * p.a) / 2
}

function makeBackgroundTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 900
  const ctx = canvas.getContext('2d')
  const grad = ctx.createRadialGradient(450, 360, 40, 450, 460, 640)
  grad.addColorStop(0, '#17464b')
  grad.addColorStop(0.45, '#0d2c33')
  grad.addColorStop(1, '#06141a')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 900, 900)
  ctx.strokeStyle = 'rgba(120, 220, 212, 0.09)'
  ctx.lineWidth = 1
  for (let i = 0; i <= 18; i += 1) {
    const p = i * 50
    ctx.beginPath()
    ctx.moveTo(p, 0)
    ctx.lineTo(p, 900)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, p)
    ctx.lineTo(900, p)
    ctx.stroke()
  }
  const bottom = ctx.createLinearGradient(0, 560, 0, 900)
  bottom.addColorStop(0, 'rgba(6, 20, 26, 0)')
  bottom.addColorStop(1, 'rgba(6, 20, 26, 0.92)')
  ctx.fillStyle = bottom
  ctx.fillRect(0, 560, 900, 340)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}

function makeEnvironmentTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  const grad = ctx.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, '#e3f0f1')
  grad.addColorStop(0.34, '#a9c7c9')
  grad.addColorStop(0.5, '#718f92')
  grad.addColorStop(0.64, '#3a5457')
  grad.addColorStop(1, '#162326')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 1024, 512)
  const band = ctx.createLinearGradient(0, 130, 0, 270)
  band.addColorStop(0, 'rgba(255, 255, 255, 0)')
  band.addColorStop(0.5, 'rgba(255, 255, 255, 0.18)')
  band.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = band
  ctx.fillRect(0, 130, 1024, 140)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.mapping = 303 // EquirectangularReflectionMapping
  return tex
}

function sectionName(n) {
  if (n === 3) return '正三角形'
  if (n === 4) return '矩形'
  if (n === 5) return '五边形'
  if (n === 6) return '正六边形'
  return `${n} 边形`
}

// 正方体被垂直于体对角线的平面所截：返回截面多边形（模型坐标与真实单位换算）
function computeSection(a, s) {
  const half = (a * SCALE) / 2
  const verts = []
  for (const x of [-half, half]) for (const y of [-half, half]) for (const z of [-half, half]) verts.push(new Vector3(x, y, z))
  const edges = []
  for (let i = 0; i < verts.length; i += 1)
    for (let j = i + 1; j < verts.length; j += 1) {
      let diff = 0
      if (Math.abs(verts[i].x - verts[j].x) > 1e-9) diff += 1
      if (Math.abs(verts[i].y - verts[j].y) > 1e-9) diff += 1
      if (Math.abs(verts[i].z - verts[j].z) > 1e-9) diff += 1
      if (diff === 1) edges.push([i, j])
    }
  const inv = 1 / Math.sqrt(3)
  const normal = new Vector3(inv, inv, inv)
  // s 为沿体对角线方向从顶点出发的距离（棱长单位）
  const d = (s - (Math.sqrt(3) * a) / 2) * SCALE
  const center = normal.clone().multiplyScalar(d)
  const hits = []
  for (const [i, j] of edges) {
    const p = verts[i]
    const q = verts[j]
    const dp = normal.dot(p) - d
    const dq = normal.dot(q) - d
    if (Math.abs(dp) < 1e-9) hits.push(p.clone())
    if (dp * dq < 0) {
      const t = dp / (dp - dq)
      hits.push(p.clone().lerp(q, t))
    }
  }
  const pts = []
  for (const p of hits) if (!pts.some((q) => q.distanceTo(p) < 1e-4)) pts.push(p)
  const u = new Vector3(1, -1, 0).normalize()
  const v = new Vector3().crossVectors(normal, u).normalize()
  pts.sort((p, q) => {
    const pv = p.clone().sub(center)
    const qv = q.clone().sub(center)
    return Math.atan2(pv.dot(v), pv.dot(u)) - Math.atan2(qv.dot(v), qv.dot(u))
  })
  let area = 0
  let perimeter = 0
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i]
    const q = pts[(i + 1) % pts.length]
    area += new Vector3().crossVectors(p.clone().sub(center), q.clone().sub(center)).length() / 2
    perimeter += p.distanceTo(q)
  }
  const count = pts.length
  return {
    points: pts,
    center,
    normal,
    count,
    area: area / (SCALE * SCALE),
    sideLen: count ? perimeter / count / SCALE : 0,
    label: sectionName(count),
    d,
  }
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

function glowLine(points, color, opacity = 1, dashed = false) {
  const geo = new BufferGeometry().setFromPoints(points)
  if (dashed) {
    const line = new Line(geo, new LineDashedMaterial({ color, transparent: true, opacity, dashSize: 0.12, gapSize: 0.08 }))
    line.computeLineDistances()
    return line
  }
  return new Line(geo, new LineBasicMaterial({ color, transparent: true, opacity }))
}

function circlePoints(radius, plane, segments = 128) {
  const pts = []
  for (let i = 0; i <= segments; i += 1) {
    const t = (i / segments) * Math.PI * 2
    const a = radius * Math.cos(t)
    const b = radius * Math.sin(t)
    if (plane === 'xy') pts.push(new Vector3(a, b, 0))
    else if (plane === 'yz') pts.push(new Vector3(0, a, b))
    else pts.push(new Vector3(a, 0, b))
  }
  return pts
}

export default function SolidGeometryDemo({ block }) {
  const params = block.params ?? {}
  const initial = {
    a: Number(params.a ?? 4),
    s: Number(params.s ?? (Math.sqrt(3) * Number(params.a ?? 4)) / 2),
    mode: params.mode ?? 'circum',
  }
  const stageRef = useRef(null)
  const canvasWrapRef = useRef(null)
  const labelElsRef = useRef([])
  const stateRef = useRef(initial)
  const [ui, setUi] = useState(initial)
  const [view, setView] = useState('iso')
  const [showSphere, setShowSphere] = useState(true)
  const [showAux, setShowAux] = useState(true)
  const [showSection, setShowSection] = useState(true)
  const apiRef = useRef(null)

  const section = useMemo(() => computeSection(ui.a, ui.s), [ui.a, ui.s])
  const sectionRef = useRef(section)
  sectionRef.current = section

  const flagsRef = useRef({ showSphere, showAux, showSection })
  flagsRef.current = { showSphere, showAux, showSection }

  useEffect(() => {
    const wrap = canvasWrapRef.current
    if (!wrap) return undefined
    try {
      const scene = new Scene()
      scene.background = makeBackgroundTexture()
      const camera = new PerspectiveCamera(42, 1, 0.1, 100)
      camera.position.set(...VIEW_POS.iso)
      const renderer = new WebGLRenderer({ antialias: true, alpha: true })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.outputColorSpace = SRGBColorSpace
      wrap.appendChild(renderer.domElement)

      const pmrem = new PMREMGenerator(renderer)
      const envTex = makeEnvironmentTexture()
      const envRT = pmrem.fromEquirectangular(envTex)
      scene.environment = envRT.texture
      envTex.dispose()

      const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 })
      const composer = new EffectComposer(renderer, target)
      composer.addPass(new RenderPass(scene, camera))
      composer.addPass(new UnrealBloomPass(new Vector2(600, 440), 0.72, 0.5, 0.62))
      composer.addPass(new OutputPass())

      const labelRenderer = new CSS2DRenderer()
      labelRenderer.domElement.className = 'sg-labels'
      wrap.appendChild(labelRenderer.domElement)

      const controls = new OrbitControls(camera, renderer.domElement)
      controls.enableDamping = true
      controls.dampingFactor = 0.08
      controls.rotateSpeed = 0.8
      controls.zoomSpeed = 0.9
      controls.enablePan = false
      controls.minDistance = 2.4
      controls.maxDistance = 16

      const content = new Group()
      scene.add(content)

      const addLabel = (text, position, cls = '') => {
        const div = document.createElement('div')
        div.className = `sg-label ${cls}`.trim()
        div.textContent = text
        labelElsRef.current.push(div)
        const obj = new CSS2DObject(div)
        obj.position.copy(position)
        content.add(obj)
      }

      const build = () => {
        disposeGroup(content)
        labelElsRef.current.forEach((el) => el.remove())
        labelElsRef.current = []
        const cur = stateRef.current
        const flags = flagsRef.current
        const sec = sectionRef.current
        const r = cur.a * SCALE
        const h = r / 2
        const corners = []
        for (const x of [-h, h]) for (const y of [-h, h]) for (const z of [-h, h]) corners.push(new Vector3(x, y, z))
        const boxGeo = new BoxGeometry(r, r, r)
        const box = new Mesh(
          boxGeo,
          new MeshPhysicalMaterial({
            color: C_FACE,
            metalness: 0,
            roughness: 0.32,
            transmission: 0.92,
            thickness: 0.6,
            ior: 1.32,
            clearcoat: 0.5,
            clearcoatRoughness: 0.35,
            envMapIntensity: 0.55,
            transparent: true,
            opacity: 1,
            side: 2,
            depthWrite: false,
          }),
        )
        content.add(box)
        content.add(new LineSegments(new EdgesGeometry(boxGeo), new LineBasicMaterial({ color: C_EDGE })))
        corners.forEach((c) => {
          const dot = new Mesh(new SphereGeometry(0.032, 12, 12), new MeshBasicMaterial({ color: C_VERTEX }))
          dot.position.copy(c)
          content.add(dot)
        })
        if (flags.showAux) content.add(glowLine([new Vector3(-h, -h, -h), new Vector3(h, h, h)], C_BODY_DIAG, 0.75, true))
        if (flags.showSphere) {
          const R = radiusOf(cur) * SCALE
          if (R > 0.01) {
            const sphere = new Mesh(
              new SphereGeometry(R, 48, 32),
              new MeshPhysicalMaterial({
                color: C_SPHERE,
                metalness: 0,
                roughness: 0.3,
                transmission: 0.96,
                thickness: 0.4,
                ior: 1.3,
                clearcoat: 0.45,
                clearcoatRoughness: 0.38,
                envMapIntensity: 0.5,
                transparent: true,
                opacity: 1,
                side: 2,
                depthWrite: false,
              }),
            )
            content.add(sphere)
            content.add(glowLine(circlePoints(R, 'xy'), C_SPHERE, 0.75))
            content.add(glowLine(circlePoints(R, 'yz'), C_SPHERE, 0.75))
            content.add(glowLine(circlePoints(R, 'xz'), C_SPHERE, 0.55))
            const y0 = R * 0.5
            const rr = Math.sqrt(Math.max(0, R * R - y0 * y0))
            content.add(
              glowLine(
                circlePoints(rr, 'xz', 96).map((p) => p.clone().add(new Vector3(0, y0, 0))),
                C_SPHERE,
                0.35,
              ),
            )
          }
          content.add(new Mesh(new SphereGeometry(0.05, 16, 16), new MeshBasicMaterial({ color: C_RADIUS })))
          const rVec = new Vector3(h, h, h).normalize().multiplyScalar(radiusOf(cur) * SCALE)
          content.add(glowLine([new Vector3(0, 0, 0), rVec], C_RADIUS, 0.95))
          addLabel('O', new Vector3(0, 0, 0), 'sg-label--amber')
          addLabel('R', rVec.clone().multiplyScalar(0.55), 'sg-label--amber')
        }
        if (flags.showSection && sec.points.length >= 3) {
          const shape = new Shape()
          sec.points.forEach((p, i) => (i === 0 ? shape.moveTo(p.x, p.y) : shape.lineTo(p.x, p.y)))
          shape.closePath()
          const geo = new BufferGeometry()
          const arr = []
          for (let i = 0; i < sec.points.length; i += 1) {
            const p = sec.points[i]
            const q = sec.points[(i + 1) % sec.points.length]
            arr.push(sec.center.x, sec.center.y, sec.center.z, p.x, p.y, p.z, q.x, q.y, q.z)
          }
          geo.setAttribute('position', new Float32BufferAttribute(arr, 3))
          geo.computeVertexNormals()
          content.add(new Mesh(geo, new MeshBasicMaterial({ color: C_SECTION, transparent: true, opacity: 0.16, side: 2, depthWrite: false })))
          content.add(glowLine([...sec.points, sec.points[0]], C_SECTION, 1))
          sec.points.forEach((p) => {
            const dot = new Mesh(new SphereGeometry(0.03, 10, 10), new MeshBasicMaterial({ color: C_SECTION }))
            dot.position.copy(p)
            content.add(dot)
          })
          addLabel('A', sec.points[0].clone(), 'sg-label--amber')
          if (sec.points.length > 1) addLabel('ℓ', sec.points[0].clone().lerp(sec.points[1], 0.5), 'sg-label--amber')
          addLabel('s', sec.center.clone().add(new Vector3(0, 0.12, 0)), 'sg-label--amber')
        }
        addLabel('a', new Vector3(h, -h, h), 'sg-label--cyan')
      }
      build()

      apiRef.current = { renderer, scene, camera, controls, composer, labelRenderer, pmrem, envRT, target, content, build }

      const resize = () => {
        const w = wrap.clientWidth || 1
        const hgt = wrap.clientHeight || 1
        renderer.setSize(w, hgt, false)
        renderer.domElement.style.width = '100%'
        renderer.domElement.style.height = '100%'
        composer.setSize(w, hgt)
        labelRenderer.setSize(w, hgt)
        camera.aspect = w / hgt
        camera.updateProjectionMatrix()
      }
      resize()
      const ro = new ResizeObserver(resize)
      ro.observe(wrap)

      let raf = 0
      const tick = () => {
        raf = requestAnimationFrame(tick)
        controls.update()
        composer.render()
        labelRenderer.render(scene, camera)
      }
      tick()

      return () => {
        cancelAnimationFrame(raf)
        ro.disconnect()
        disposeGroup(content)
        labelElsRef.current.forEach((el) => el.remove())
        labelElsRef.current = []
        controls.dispose()
        composer.dispose()
        envRT.dispose()
        pmrem.dispose()
        renderer.dispose()
        if (renderer.domElement.parentNode === wrap) wrap.removeChild(renderer.domElement)
        if (labelRenderer.domElement.parentNode === wrap) wrap.removeChild(labelRenderer.domElement)
        apiRef.current = null
      }
    } catch (err) {
      wrap.innerHTML = ''
      const box = document.createElement('div')
      box.className = 'demo-3d-error'
      box.textContent = `3D 演示初始化失败：${err instanceof Error ? err.message : String(err)}`
      wrap.appendChild(box)
      return undefined
    }
  }, [])

  const rebuild = () => apiRef.current?.build?.()

  const update = (patch) => {
    const next = { ...stateRef.current, ...patch }
    stateRef.current = next
    setUi(next)
    sectionRef.current = computeSection(next.a, next.s)
    rebuild()
  }

  const toggle = (key) => {
    const next = !flagsRef.current[key]
    flagsRef.current = { ...flagsRef.current, [key]: next }
    if (key === 'showSphere') setShowSphere(next)
    if (key === 'showAux') setShowAux(next)
    if (key === 'showSection') setShowSection(next)
    rebuild()
  }

  const switchView = (key) => {
    setView(key)
    const api = apiRef.current
    if (!api) return
    api.camera.position.set(...VIEW_POS[key])
    api.controls.target.set(0, 0, 0)
    api.controls.update()
  }

  const zoomBy = (factor) => {
    const api = apiRef.current
    if (!api) return
    const offset = api.camera.position.clone().sub(api.controls.target)
    const len = MathUtils.clamp(offset.length() * factor, 2.4, 16)
    api.camera.position.copy(api.controls.target).add(offset.normalize().multiplyScalar(len))
    api.controls.update()
  }

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else stageRef.current?.requestFullscreen?.()
  }

  const maxS = Math.sqrt(3) * ui.a
  const R = radiusOf(ui)
  const areaText = section.count === 6 ? `S = 3√3·a²/4 = ${((3 * Math.sqrt(3) * ui.a * ui.a) / 4).toFixed(2)} cm²` : `S = ${section.area.toFixed(2)} cm²`

  return (
    <div className="sg-shell">
      <div className="sg-stage" ref={stageRef}>
        <div className="sg-stage-head">
          <span className="sg-badge">
            {section.label} · {section.count} 边
          </span>
          <div className="sg-toggles">
            <button type="button" className={`sg-toggle ${showSphere ? 'on' : ''}`} onClick={() => toggle('showSphere')}>
              外接球
            </button>
            <button type="button" className={`sg-toggle ${showAux ? 'on' : ''}`} onClick={() => toggle('showAux')}>
              辅助线
            </button>
            <button type="button" className={`sg-toggle ${showSection ? 'on' : ''}`} onClick={() => toggle('showSection')}>
              截面
            </button>
            <button type="button" className="sg-toggle" onClick={toggleFullscreen}>
              全屏
            </button>
          </div>
        </div>
        <div className="sg-canvas-wrap" ref={canvasWrapRef} />
        <div className="sg-zoom" role="group" aria-label="缩放控制">
          <button type="button" onClick={() => zoomBy(0.82)} aria-label="放大">
            +
          </button>
          <button type="button" onClick={() => switchView('iso')} aria-label="复位">
            ⌖
          </button>
          <button type="button" onClick={() => zoomBy(1.22)} aria-label="缩小">
            −
          </button>
        </div>
        <div className="sg-stage-foot">
          <span className="sg-gesture">拖拽旋转 · 滚轮缩放</span>
          <div className="sg-view-switch" role="group" aria-label="视角切换">
            {Object.keys(VIEW_LABEL).map((key) => (
              <button type="button" className={key === view ? 'on' : ''} onClick={() => switchView(key)} key={key}>
                {VIEW_LABEL[key]}
              </button>
            ))}
          </div>
        </div>
      </div>
      <aside className="sg-console">
        <div className="sg-console-title">切割控制台</div>
        <div className="sg-console-subtitle">实时读数</div>
        <p className="sg-console-note">所有数值由同一组几何数据驱动，与 3D 视图同步。</p>
        <div className="sg-section-card">
          <div className="sg-section-card-head">
            <span>当前截面</span>
            <strong>{section.label}</strong>
          </div>
          <div className="sg-metrics">
            <div className="sg-metric">
              <span>面积 S</span>
              <strong>
                {section.area.toFixed(2)}
                <small>cm²</small>
              </strong>
            </div>
            <div className="sg-metric">
              <span>边长 ℓ</span>
              <strong>
                {section.sideLen.toFixed(2)}
                <small>cm</small>
              </strong>
            </div>
            <div className="sg-metric">
              <span>外接球 R</span>
              <strong>
                {R.toFixed(2)}
                <small>cm</small>
              </strong>
            </div>
            <div className="sg-metric">
              <span>平面位置 s</span>
              <strong>
                {ui.s.toFixed(2)}
                <small>cm</small>
              </strong>
            </div>
          </div>
          <div className="sg-formula">{areaText}</div>
        </div>
        <div className="sg-slider-block">
          <div className="sg-slider-head">
            <span>切割位置 s</span>
            <strong>{ui.s.toFixed(1)} cm</strong>
          </div>
          <input className="sg-slider sg-slider--warm" type="range" min={0} max={maxS} step={0.05} value={ui.s} onChange={(e) => update({ s: Number(e.target.value) })} />
          <div className="sg-ticks">
            <span>0</span>
            <span>a</span>
            <span>1.5a</span>
            <span>2a</span>
            <span>3a</span>
          </div>
        </div>
        <div className="sg-slider-block">
          <div className="sg-slider-head">
            <span>棱长 a</span>
            <strong>{ui.a.toFixed(1)} cm</strong>
          </div>
          <input
            className="sg-slider sg-slider--cool"
            type="range"
            min={2}
            max={6}
            step={0.1}
            value={ui.a}
            onChange={(e) => {
              const a = Number(e.target.value)
              update({ a, s: MathUtils.clamp(ui.s, 0, Math.sqrt(3) * a) })
            }}
          />
          <div className="sg-ticks">
            <span>2.0</span>
            <span>3.0</span>
            <span>4.0</span>
            <span>5.0</span>
            <span>6.0</span>
          </div>
        </div>
        <div className="sg-mode-block">
          <span className="sg-mode-label">球的类型</span>
          <div className="sg-mode-switch" role="group" aria-label="球的类型">
            {['circum', 'inscribed', 'edge'].map((mode) => (
              <button type="button" className={mode === ui.mode ? 'on' : ''} onClick={() => update({ mode })} key={mode}>
                {MODE_LABEL[mode]}
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  )
}
