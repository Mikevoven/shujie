import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import BrandMark from './BrandMark.jsx'

export default function AppShell({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <Link className="app-brand" to="/">
            <BrandMark size={34} />
            <span className="app-brand-text">
              <strong>数阶</strong>
              <small>高中数学题库</small>
            </span>
          </Link>
          <div className="app-user">
            <span className={`app-role ${user?.role === 'guest' ? 'app-role--guest' : ''}`}>
              {user?.role === 'guest' ? '访客模式' : user?.displayName ?? '超级管理员'}
            </span>
            <span className="app-username">{user?.role === 'guest' ? '免登录浏览' : user?.username}</span>
            <button
              className="app-logout"
              type="button"
              onClick={() => {
                logout()
                navigate('/login', { replace: true })
              }}
            >
              {user?.role === 'guest' ? '退出访客' : '退出登录'}
            </button>
          </div>
        </div>
      </header>
      <main className="app-main">{children}</main>
    </div>
  )
}

export function RequireAuth() {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  )
}
