import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { findProblem } from '../lib/content.js'
import MathContent from '../components/MathContent.jsx'

export default function ProblemDetail() {
  const { id } = useParams()
  const problem = findProblem(id)
  const [showHint, setShowHint] = useState(false)

  if (!problem) {
    return (
      <div className="page">
        <div className="empty">
          <p>未找到题目：{id}</p>
          <Link to="/">返回首页</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <Link className="back-link" to={problem.backTo ?? '/'}>
        ← 返回 {problem.nodeTitle}
      </Link>
      <header className="detail-header">
        <div className="detail-kicker">
          <span className={`card-kind ${problem.kind === 'exercise' ? 'card-kind--exercise' : 'card-kind--example'}`}>
            {problem.label}
          </span>
          <span className="detail-source">{problem.source}</span>
        </div>
        <h1>{problem.title}</h1>
        <div className="detail-tags">
          {problem.tags.map((tag) => (
            <span className="tag" key={tag}>
              {tag}
            </span>
          ))}
          <span className="tag tag-difficulty">难度 {problem.difficulty}/5</span>
        </div>
      </header>

      <section className="block">
        <h2 className="block-title">题目</h2>
        <MathContent content={problem.stem} />
      </section>

      {problem.options && problem.options.length > 0 && (
        <section className="block">
          <h2 className="block-title">选项</h2>
          <ol className="option-list">
            {problem.options.map((opt, i) => (
              <li key={i}>
                <span className="option-mark">{String.fromCharCode(65 + i)}.</span>
                <MathContent content={opt} />
              </li>
            ))}
          </ol>
        </section>
      )}

      {problem.hasHint && (
        <section className="block block-hint">
          <button
            type="button"
            className={`hint-toggle hint-toggle--big ${showHint ? 'is-open' : ''}`}
            aria-expanded={showHint}
            onClick={() => setShowHint((v) => !v)}
          >
            <span className="hint-icon" aria-hidden="true">💡</span>
            {showHint ? '收起思路提示' : '提示思路（先自己想，再点开）'}
          </button>
          {showHint && (
            <div className="hint-panel hint-panel--detail">
              <MathContent content={problem.hint} />
            </div>
          )}
        </section>
      )}

      {problem.answer ? (
        <section className="block">
          <h2 className="block-title">答案</h2>
          <div className="answer-box">
            <MathContent content={problem.answer} />
          </div>
        </section>
      ) : null}

      {problem.analysis ? (
        <section className="block">
          <h2 className="block-title">解析</h2>
          <MathContent content={problem.analysis} />
        </section>
      ) : null}

      {!problem.hasSolution ? (
        <section className="block">
          <h2 className="block-title">答案与解析</h2>
          <p className="solution-placeholder">本题暂无参考答案与解析，可先独立完成，后续会陆续补充。</p>
        </section>
      ) : null}
    </div>
  )
}
