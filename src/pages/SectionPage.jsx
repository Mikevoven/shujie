import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { getBook, getSection } from '../data/sections.js'
import { getNodeContent } from '../lib/content.js'
import SectionIconView from '../components/SectionIconView.jsx'
import MathContent from '../components/MathContent.jsx'
import ProblemCard from '../components/ProblemCard.jsx'

function Chevron({ open }) {
  return (
    <svg className={`nav-chevron ${open ? 'open' : ''}`} width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="M5 3l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function BlankState() {
  return (
    <div className="content-blank">
      <div className="blank-symbol" aria-hidden="true">
        <svg width="46" height="46" viewBox="0 0 46 46" fill="none">
          <rect x="8" y="6" width="30" height="34" rx="4" stroke="currentColor" strokeWidth="1.6" />
          <path d="M14 16h18M14 23h18M14 30h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </div>
      <p>内容整理中</p>
      <span>请从左侧目录选择章节</span>
    </div>
  )
}

export default function SectionPage() {
  const { sectionId, bookId, nodeId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const section = getSection(sectionId)
  const book = getBook(section, bookId)
  const [collapsed, setCollapsed] = useState(false)
  const [openChapters, setOpenChapters] = useState({})
  const sidebarRef = useRef(null)
  const nodeRefs = useRef({})
  const lastScrolledRef = useRef('')

  useEffect(() => {
    if (!book) return
    const target = nodeId ? nodeId.split('-')[0] : book.chapters[0]?.id
    if (target) setOpenChapters((prev) => ({ ...prev, [target]: true }))
  }, [book, nodeId])

  // 点击/切换到某一节时，把该节目录项滚动到目录区顶部，聚焦当前学习位置
  useEffect(() => {
    if (!nodeId) return undefined
    const key = `${bookId}/${nodeId}`
    if (lastScrolledRef.current === key) return undefined
    const raf = requestAnimationFrame(() => {
      const container = sidebarRef.current
      const el = nodeRefs.current[nodeId]
      if (!container || !el) return
      lastScrolledRef.current = key
      const top = el.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 12
      const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      container.scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' })
    })
    return () => cancelAnimationFrame(raf)
  }, [nodeId, bookId, openChapters, collapsed, book])

  // 跳转到知识点锚点（来自题目详情的「回到知识点」）
  useEffect(() => {
    if (!nodeId || !location.hash) return
    const id = decodeURIComponent(location.hash.slice(1))
    let tries = 0
    let timer = null
    const tick = () => {
      const el = document.getElementById(id)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        el.classList.add('anchor-flash')
        setTimeout(() => el.classList.remove('anchor-flash'), 2200)
        return
      }
      if (tries++ < 30) timer = setTimeout(tick, 120)
    }
    timer = setTimeout(tick, 80)
    return () => clearTimeout(timer)
  }, [nodeId, location.hash])

  if (!section) return <Navigate to="/" replace />

  const chapter = book?.chapters.find((c) => c.nodes.some((n) => n.id === nodeId))
  const node = chapter?.nodes.find((n) => n.id === nodeId)
  const content = nodeId ? getNodeContent(nodeId) : null

  const crumbs = [section.title]
  if (book) crumbs.push(book.title)
  if (chapter) crumbs.push(chapter.title.replace(/^第\s*\d+\s*\章\s*/, ''))
  if (node) crumbs.push(node.title.replace(/^\d+(\.\d+)*\s*/, ''))

  return (
    <div className={`section-page ${collapsed ? 'is-collapsed' : ''}`}>
      <aside className="section-sidebar">
        <div className="sidebar-top">
          <Link className="sidebar-back" to="/" title="返回主页">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M13 8H4M7 5L4 8l3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {!collapsed && <span>返回主页</span>}
          </Link>
          <button
            className="sidebar-toggle"
            type="button"
            title={collapsed ? '展开目录' : '收起目录'}
            aria-label={collapsed ? '展开目录' : '收起目录'}
            onClick={() => setCollapsed((v) => !v)}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d={collapsed ? 'M6 3l5 5-5 5' : 'M10 3L5 8l5 5'}
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
        {collapsed ? (
          <div className="sidebar-collapsed-mark" aria-hidden="true">
            <SectionIconView name={section.icon} size={22} />
          </div>
        ) : (
          <div className="sidebar-content" ref={sidebarRef}>
            <div className="sidebar-section-head">
              <span className={`sidebar-icon ${section.tone}`}>
                <SectionIconView name={section.icon} size={20} />
              </span>
              <div>
                <div className="sidebar-section-title">{section.title}</div>
                <div className="sidebar-section-sub">{section.subtitle}</div>
              </div>
            </div>
            {section.books.length === 0 ? (
              <div className="sidebar-empty">
                <p>目录整理中</p>
                <span>该板块章节目录暂未录入</span>
              </div>
            ) : (
              <nav className="sidebar-nav" aria-label="讲义目录">
                <div className="nav-group-label">教材书目</div>
                {section.books.map((b) => {
                  const active = b.id === bookId
                  const hasChapters = b.chapters.length > 0
                  return (
                    <div className="nav-book" key={b.id}>
                      <button
                        className={`nav-book-button ${active ? 'active' : ''}`}
                        type="button"
                        onClick={() => navigate(`/section/${section.id}/${b.id}`)}
                      >
                        <span>{b.title}</span>
                        {hasChapters && <Chevron open={active} />}
                      </button>
                      {active && (
                        <div className="nav-chapters">
                          {hasChapters ? (
                            b.chapters.map((c) => {
                              const isOpen = openChapters[c.id] ?? false
                              return (
                                <div className="nav-chapter" key={c.id}>
                                  <button
                                    className="nav-chapter-button"
                                    type="button"
                                    onClick={() => setOpenChapters((prev) => ({ ...prev, [c.id]: !isOpen }))}
                                  >
                                    <Chevron open={isOpen} />
                                    <span>{c.title}</span>
                                  </button>
                                  {isOpen && (
                                    <div className="nav-nodes">
                                      {c.nodes.map((n) => (
                                        <button
                                          className={`nav-node ${n.id === nodeId ? 'active' : ''}`}
                                          type="button"
                                          key={n.id}
                                          ref={(el) => {
                                            if (el) nodeRefs.current[n.id] = el
                                          }}
                                          onClick={() => navigate(`/section/${section.id}/${b.id}/${n.id}`)}
                                        >
                                          <span>{n.title}</span>
                                          {n.page !== undefined && <span className="nav-page">{n.page}</span>}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )
                            })
                          ) : (
                            <div className="nav-book-empty">内容整理中</div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </nav>
            )}
          </div>
        )}
      </aside>
      <main className="section-content">
        <div className="content-topbar">
          <nav className="breadcrumb" aria-label="当前位置">
            {crumbs.map((c, i) => (
              <span className="breadcrumb-item" key={`${c}-${i}`}>
                {i > 0 && <span className="breadcrumb-sep">/</span>}
                <span className={i === crumbs.length - 1 ? 'current' : ''}>{c}</span>
              </span>
            ))}
          </nav>
        </div>
        <div className="content-body">
          {content && node ? (
            <article className="content-article content-article--lecture">
              <div className="content-article-head">
                <h1>{node.title}</h1>
                {chapter && <p>{book.title} · {chapter.title.replace(/^第\s*\d+\s*章\s*/, '')}</p>}
              </div>
              <div className="lecture">
                {content.blocks.map((block, i) =>
                  block.type === 'md' ? (
                    <MathContent key={`md-${i}`} content={block.content} headingIds={block.headings} className="lecture-md" />
                  ) : (
                    <ProblemCard key={block.problem.id} problem={block.problem} />
                  ),
                )}
              </div>
            </article>
          ) : (
            <BlankState />
          )}
        </div>
      </main>
    </div>
  )
}
