import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { sections } from '../data/sections.js'
import SectionIconView from '../components/SectionIconView.jsx'

export default function HomePage() {
  const { user } = useAuth()
  return (
    <div className="home-page">
      <header className="home-hero">
        <div className="home-hero-inner">
          <div className="home-hero-copy">
            <p className="home-eyebrow">SHUJIE · 高中数学学习平台</p>
            <h1>欢迎回来，{user?.username ?? '同学'}</h1>
            <p className="home-subtitle">从一个知识点开始，找到自己的解题节奏。</p>
          </div>
          <div className="home-hero-mark" aria-hidden="true">
            <svg viewBox="0 0 160 120" fill="none">
              <path d="M8 100l42-52 26 30 32-46 44 68H8Z" fill="currentColor" opacity="0.1" />
              <path d="M8 100l42-52 26 30 32-46 44 68" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2" strokeLinejoin="round" />
              <circle cx="108" cy="32" r="4" fill="currentColor" opacity="0.7" />
            </svg>
          </div>
        </div>
      </header>
      <main className="home-main">
        <div className="home-section-head">
          <h2>学习板块</h2>
          <p>选择板块，进入讲义与题库</p>
        </div>
        <div className="home-grid">
          {sections.map((section) => (
            <Link className={`home-card ${section.tone}`} to={`/section/${section.id}`} key={section.id}>
              <div className="home-card-icon">
                <SectionIconView name={section.icon} size={30} />
              </div>
              <div className="home-card-body">
                <h3>{section.title}</h3>
                <p className="home-card-sub">{section.subtitle}</p>
                <p className="home-card-desc">{section.description}</p>
              </div>
              <div className="home-card-foot">
                <span>进入板块</span>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3 8h9M9 5l3 3-3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  )
}
