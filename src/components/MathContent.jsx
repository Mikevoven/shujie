import Markdown from 'react-markdown'
import remarkMath from 'remark-math'
import remarkGfm from 'remark-gfm'
import rehypeKatex from 'rehype-katex'
import DemoRenderer, { parseDemoBlock } from './DemoRenderer.jsx'
import { figureSvg } from '../content/figures.js'

const svgUriCache = new Map()
function svgToDataUri(svg) {
  if (svgUriCache.has(svg)) return svgUriCache.get(svg)
  const uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  svgUriCache.set(svg, uri)
  return uri
}

function CodeBlock({ className, children }) {
  const lang = /language-(\w+)/.exec(className ?? '')?.[1]
  if (lang === 'demo') {
    const raw = String(children).replace(/\n$/, '')
    return <DemoRenderer block={parseDemoBlock(raw)} raw={raw} />
  }
  return <code className={className}>{children}</code>
}

function PreBlock({ children, ...props }) {
  const cls = children?.props?.className ?? ''
  if (typeof cls === 'string' && cls.includes('language-demo')) return children
  return <pre {...props}>{children}</pre>
}

function Figure({ src = '', alt = '' }) {
  const key = src.startsWith('./') ? src : `./${src.replace(/^\/+/, '')}`
  const svg = figureSvg[key]
  if (!svg) return <img src={src} alt={alt} />
  return <img className="md-figure" src={svgToDataUri(svg)} alt={alt} />
}

// 把「A. ![图] B. ![图] …」这类图片选项合并成紧凑的 2 列网格
function rehypeOptionImageGrid() {
  return (tree) => {
    const isWhitespace = (node) => node?.type === 'text' && !node.value.trim()
    const parseOption = (node) => {
      if (!node || node.type !== 'element' || node.tagName !== 'p') return null
      const kids = node.children || []
      if (kids.length !== 2) return null
      const [labelNode, imgNode] = kids
      if (labelNode?.type !== 'text' || imgNode?.type !== 'element' || imgNode.tagName !== 'img') return null
      const m = /^\s*([A-DＡ-Ｄ])[.．、]?\s*$/.exec(labelNode.value)
      if (!m) return null
      return { mark: `${m[1].toUpperCase()}．`, img: imgNode }
    }

    const walk = (node) => {
      if (!node?.children) return
      node.children.forEach(walk)
      const next = []
      const children = node.children
      for (let i = 0; i < children.length; i++) {
        const first = parseOption(children[i])
        if (!first) {
          next.push(children[i])
          continue
        }
        const items = [children[i]]
        let j = i + 1
        let whitespace = []
        while (j < children.length) {
          if (isWhitespace(children[j])) {
            whitespace.push(children[j])
            j += 1
            continue
          }
          const opt = parseOption(children[j])
          if (!opt) break
          items.push(children[j])
          whitespace = []
          j += 1
        }
        if (items.length < 2) {
          next.push(children[i])
          continue
        }
        const gridItems = items.map((item) => {
          const opt = parseOption(item)
          return {
            type: 'element',
            tagName: 'div',
            properties: { className: ['option-image-item'] },
            children: [
              {
                type: 'element',
                tagName: 'div',
                properties: { className: ['option-image-head'] },
                children: [{ type: 'element', tagName: 'span', properties: { className: ['option-mark'] }, children: [{ type: 'text', value: opt.mark }] }],
              },
              {
                type: 'element',
                tagName: 'div',
                properties: { className: ['option-image-media'] },
                children: [opt.img],
              },
            ],
          }
        })
        next.push({
          type: 'element',
          tagName: 'div',
          properties: { className: ['option-image-grid'] },
          children: gridItems,
        })
        i = j - 1
      }
      node.children = next
    }
    walk(tree)
  }
}

// 给 h2/h3/h4 依次挂上稳定的锚点 id
function rehypeHeadingIds(options = {}) {
  const ids = options.ids || []
  return (tree) => {
    let i = 0
    const walk = (node) => {
      if (!node || !node.children) return
      if (node.type === 'element' && /^h[2-4]$/.test(node.tagName)) {
        const id = ids[i++] || `h-0-${i}`
        node.properties = { ...(node.properties || {}), id }
        const cls = node.properties.className || []
        node.properties.className = Array.isArray(cls) ? [...cls, 'anchored-heading'] : [cls, 'anchored-heading']
      }
      node.children.forEach(walk)
    }
    walk(tree)
  }
}

export default function MathContent({ content, className = '', headingIds, offsetTop = 0 }) {
  return (
    <div className={`math-content ${className}`.trim()} style={offsetTop ? { '--anchor-offset': `${offsetTop}px` } : undefined}>
      <Markdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeOptionImageGrid, [rehypeKatex, { throwOnError: false, strict: 'ignore' }], [rehypeHeadingIds, { ids: headingIds }]]}
        components={{ code: CodeBlock, pre: PreBlock, img: Figure }}
      >
        {content}
      </Markdown>
    </div>
  )
}
