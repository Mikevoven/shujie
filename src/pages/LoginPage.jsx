import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { getLastUsername, useAuth } from '../auth/AuthContext.jsx'
import BrandMark from '../components/BrandMark.jsx'

function UserIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="7" r="3.2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M4.2 17c.6-3 2.7-4.6 5.8-4.6s5.2 1.6 5.8 4.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="10" width="16" height="11" rx="2.4" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

function EyeIcon({ hidden }) {
  return hidden ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
      <path d="M9.9 5.2A9.7 9.7 0 0 1 12 5c5 0 9 4.5 10 7-0.5 1.2-1.2 2.4-2.1 3.4M6.2 6.2C4.4 7.7 3 9.6 2 12c1 2.5 5 7 10 7 1.6 0 3.1-.4 4.5-1.1" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  )
}

export default function LoginPage() {
  const { user, login, loginGuest } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState(() => getLastUsername())
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showTip, setShowTip] = useState(false)

  if (user) return <Navigate to="/" replace />
  const from = location.state?.from?.pathname ?? '/'

  const handleGuest = () => {
    loginGuest()
    navigate(from, { replace: true })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    const name = username.trim()
    if (!name) return setError('请输入账号')
    if (!password) return setError('请输入密码')
    setSubmitting(true)
    setError('')
    try {
      const ok = await login(name, password, remember)
      if (ok) navigate(from, { replace: true })
      else setError('账号或密码错误，请重试')
    } catch {
      setError('登录失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
    return undefined
  }

  return (
    <div className="login-page">
      <aside className="login-hero">
        <div className="hero-grid" aria-hidden="true" />
        <svg className="hero-art" viewBox="0 0 420 260" fill="none" aria-hidden="true">
          <path d="M20 224L122 108l54 62 76-104 148 158H20Z" fill="currentColor" opacity="0.07" />
          <path d="M20 224L122 108l54 62 76-104 148 158" stroke="currentColor" strokeOpacity="0.22" strokeWidth="2" strokeLinejoin="round" />
          <path d="M122 108l54 62 76-104" stroke="currentColor" strokeOpacity="0.4" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="122" cy="108" r="4" fill="currentColor" opacity="0.6" />
          <circle cx="252" cy="66" r="4" fill="currentColor" opacity="0.6" />
        </svg>
        <div className="hero-brand">
          <BrandMark size={44} />
          <span className="hero-brand-name">数阶</span>
        </div>
        <div className="hero-copy">
          <p className="hero-kicker">每一步，都是新的高度</p>
          <h1>
            每一步，
            <br />
            都离山顶更近。
          </h1>
          <p className="hero-subtitle">从一个知识点开始，找到自己的解题节奏。</p>
        </div>
        <div className="hero-footer">
          <span>交互式数学学习</span>
          <span className="hero-dot" />
          <span>公式 · 图像 · 解析</span>
        </div>
      </aside>
      <main className="login-panel">
        <div className="login-card">
          <div className="login-card-head">
            <h2>欢迎回来</h2>
            <p>登录数阶，继续你的数学旅程</p>
          </div>
          <form onSubmit={handleSubmit} noValidate>
            <div className="login-field">
              <label className="login-label" htmlFor="login-username">
                账号
              </label>
              <div className="login-input-wrap">
                <span className="login-input-icon">
                  <UserIcon />
                </span>
                <input
                  id="login-username"
                  className="login-input"
                  type="text"
                  autoComplete="username"
                  placeholder="请输入账号"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value)
                    setError('')
                  }}
                />
              </div>
            </div>
            <div className="login-field">
              <label className="login-label" htmlFor="login-password">
                密码
              </label>
              <div className="login-input-wrap">
                <span className="login-input-icon">
                  <LockIcon />
                </span>
                <input
                  id="login-password"
                  className="login-input login-input-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="请输入密码"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setError('')
                  }}
                />
                <button
                  className="login-eye"
                  type="button"
                  aria-label={showPassword ? '隐藏密码' : '显示密码'}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  <EyeIcon hidden={showPassword} />
                </button>
              </div>
            </div>
            <div className="login-options">
              <label className="login-remember">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                <span>记住登录状态</span>
              </label>
              <button className="login-text-button" type="button" onClick={() => setShowTip(true)}>
                忘记密码？
              </button>
            </div>
            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}
            {showTip && (
              <p className="login-tip" role="status">
                本地演示版由服务器管理员统一分发账号，请联系管理员处理。
              </p>
            )}
            <button className="login-submit" type="submit" disabled={submitting}>
              {submitting ? '登录中…' : '登录'}
            </button>
          </form>
          <div className="login-divider">
            <span>或</span>
          </div>
          <button className="login-guest-button" type="button" onClick={handleGuest}>
            以访客身份进入
          </button>
          <p className="login-guest-note">无需账号，直接查看全部讲义、例题、解析与交互演示</p>
          <p className="login-note">教师账号由服务器管理员分发</p>
        </div>
      </main>
    </div>
  )
}
