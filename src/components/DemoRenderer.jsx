import { lazy, Suspense, useEffect, useRef, useState } from 'react'

const JSXGraphDemo = lazy(() => import('../demos/JSXGraphDemo.jsx'))
const MathBoxDemo = lazy(() => import('../demos/MathBoxDemo.jsx'))
const SolidGeometryDemo = lazy(() => import('../demos/SolidGeometryDemo.jsx'))

const ACTIVE_ENGINES = new Set(['jsxgraph', 'mathbox', 'solid-3d'])
const VALID_ENGINES = ['jsxgraph', 'mathbox', 'solid-3d', 'geogebra']

const ENGINE_LABEL = {
  jsxgraph: '2D · JSXGraph',
  mathbox: '3D · MathBox',
  'solid-3d': '3D · 立体几何',
  geogebra: 'GeoGebra',
}

export function parseDemoBlock(raw) {
  try {
    const data = JSON.parse(raw)
    if (typeof data !== 'object' || !data) return null
    if (!data.engine || !VALID_ENGINES.includes(data.engine) || typeof data.preset !== 'string') return null
    return data
  } catch {
    return null
  }
}

function DemoPlaceholder({ block, raw, loading = false }) {
  if (!block) {
    return (
      <div className="demo demo-invalid">
        <div className="demo-title">演示块声明无效</div>
        <pre className="demo-raw">{raw}</pre>
      </div>
    )
  }
  return (
    <div className="demo">
      <div className="demo-head">
        <span className="demo-badge">演示块</span>
        <span className="demo-engine">{ENGINE_LABEL[block.engine] ?? block.engine}</span>
        <span className="demo-preset">{block.preset}</span>
      </div>
      <div className="demo-body">
        <div className="demo-frame" aria-hidden="true">
          <span className="demo-corner demo-corner-tl" />
          <span className="demo-corner demo-corner-tr" />
          <span className="demo-corner demo-corner-bl" />
          <span className="demo-corner demo-corner-br" />
          <span className="demo-cross">演示区域</span>
        </div>
        <p className="demo-caption">{block.caption ?? '交互演示'}</p>
      </div>
      <div className="demo-foot">{loading ? '滚动到此处后加载交互演示' : `该引擎（${block.engine}）暂未接入`}</div>
    </div>
  )
}

export default function DemoRenderer({ block, raw }) {
  const slotRef = useRef(null)
  const [visible, setVisible] = useState(false)
  const active = !!block && ACTIVE_ENGINES.has(block.engine)

  useEffect(() => {
    if (visible || !active) return undefined
    const el = slotRef.current
    if (!el) return undefined
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return undefined
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '150px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [visible, active])

  return (
    <div className="demo-slot" ref={slotRef}>
      {!block || !active ? (
        <DemoPlaceholder block={block} raw={raw} />
      ) : visible ? (
        <Suspense fallback={<DemoPlaceholder block={block} raw={raw} loading />}>
          {block.engine === 'mathbox' ? (
            <MathBoxDemo block={block} />
          ) : block.engine === 'solid-3d' ? (
            <SolidGeometryDemo block={block} />
          ) : (
            <JSXGraphDemo block={block} />
          )}
        </Suspense>
      ) : (
        <DemoPlaceholder block={block} raw={raw} loading />
      )}
    </div>
  )
}
