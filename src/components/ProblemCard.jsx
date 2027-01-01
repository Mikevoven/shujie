import { useState } from 'react'
import { Link } from 'react-router-dom'
import MathContent from './MathContent.jsx'

export function knowledgeHref(problem) {
  if (!problem?.knowledge?.id) return null
  return `${problem.backTo ?? '/'}#${problem.knowledge.id}`
}

export default function ProblemCard({ problem }) {
  const isExercise = problem.kind === 'exercise'
  const [showHint, setShowHint] = useState(false)
  return (
    <article className={`card card--${problem.kind}`}>
      <div className="card-top">
        <span className={`card-kind ${isExercise ? 'card-kind--exercise' : 'card-kind--example'}`}>
          {problem.label ?? problem.kindLabel ?? '例题'}
        </span>
        <h2 className="card-title">
          <Link to={`/problem/${problem.id}`}>{problem.title}</Link>
        </h2>
        <span className="card-stars" aria-label={`难度 ${problem.difficulty} 星`}>
          {'★'.repeat(problem.difficulty)}
          <span className="star-off">{'☆'.repeat(Math.max(0, 5 - problem.difficulty))}</span>
        </span>
      </div>
      <div className="card-stem">
        <MathContent content={problem.stem} />
      </div>

      {problem.hasHint && (
        <div className="card-hint">
          <button
            type="button"
            className={`hint-toggle ${showHint ? 'is-open' : ''}`}
            aria-expanded={showHint}
            onClick={() => setShowHint((v) => !v)}
          >
            <span className="hint-icon" aria-hidden="true">💡</span>
            {showHint ? '收起思路提示' : '提示思路'}
          </button>
          {showHint && (
            <div className="hint-panel">
              <MathContent content={problem.hint} />
            </div>
          )}
        </div>
      )}

      <div className="card-tags">
        {problem.tags.map((tag) => (
          <span className="tag" key={tag}>
            {tag}
          </span>
        ))}
      </div>
      <div className="card-foot">
        <span className="card-source">{problem.source}</span>
        <Link className="card-link" to={`/problem/${problem.id}`}>
          {problem.hasSolution === false ? '查看题目 →' : '查看答案与解析 →'}
        </Link>
      </div>
    </article>
  )
}
