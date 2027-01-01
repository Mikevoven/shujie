import { createContext, useCallback, useContext, useMemo, useState } from 'react'

// 本地演示版：管理员账号写死在前端，仅用于原型阶段。
// 正式上线前需改为服务端账号体系（见 README「后续阶段」）。
const AuthContext = createContext(null)

const ADMIN_ACCOUNT = {
  username: 'Yang',
  sha256: 'b21984af1d28eb5ee77ea15a121d0f1ff802bf7912deef483b9066e9ff128dab',
  fnv: '8fbe88b9b597cf41',
  displayName: '超级管理员',
  role: 'super_admin',
}

const GUEST_ACCOUNT = {
  username: 'guest',
  displayName: '访客',
  role: 'guest',
}

const SESSION_KEY = 'math-site-session'
const LAST_USER_KEY = 'math-site-last-username'

function getStorage(kind) {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage
  } catch {
    return null
  }
}

function readSession() {
  for (const kind of ['local', 'session']) {
    try {
      const raw = getStorage(kind)?.getItem(SESSION_KEY)
      if (!raw) continue
      const data = JSON.parse(raw)
      const isAdmin = data.username === ADMIN_ACCOUNT.username && data.role === ADMIN_ACCOUNT.role
      const isGuest = data.username === GUEST_ACCOUNT.username && data.role === GUEST_ACCOUNT.role
      if ((isAdmin || isGuest) && typeof data.loginAt === 'number') {
        const account = isAdmin ? ADMIN_ACCOUNT : GUEST_ACCOUNT
        return {
          username: account.username,
          displayName: account.displayName,
          role: account.role,
          loginAt: data.loginAt,
        }
      }
    } catch {
      /* ignore */
    }
  }
  return null
}

function fnv1a(text) {
  let h1 = 0x811c9dc5
  let h2 = 16777619
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ code, 16777619)
    h2 = Math.imul(h2 + code, 0x85ebca77)
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')
}

function toHex(bytes) {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function verifyPassword(password) {
  if (globalThis.crypto?.subtle) {
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password))
      return toHex(digest) === ADMIN_ACCOUNT.sha256
    } catch {
      /* fall through */
    }
  }
  return fnv1a(password) === ADMIN_ACCOUNT.fnv
}

export function getLastUsername() {
  try {
    return getStorage('local')?.getItem(LAST_USER_KEY) ?? ''
  } catch {
    return ''
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readSession())

  const login = useCallback(async (username, password, remember) => {
    const name = username.trim()
    if (name !== ADMIN_ACCOUNT.username || !(await verifyPassword(password))) return false
    const session = {
      username: ADMIN_ACCOUNT.username,
      displayName: ADMIN_ACCOUNT.displayName,
      role: ADMIN_ACCOUNT.role,
      loginAt: Date.now(),
    }
    setUser(session)
    for (const kind of ['local', 'session']) {
      try {
        getStorage(kind)?.removeItem(SESSION_KEY)
      } catch {
        /* ignore */
      }
    }
    try {
      getStorage(remember ? 'local' : 'session')?.setItem(SESSION_KEY, JSON.stringify(session))
    } catch {
      /* ignore */
    }
    try {
      getStorage('local')?.setItem(LAST_USER_KEY, name)
    } catch {
      /* ignore */
    }
    return true
  }, [])

  const loginGuest = useCallback(() => {
    const session = {
      username: GUEST_ACCOUNT.username,
      displayName: GUEST_ACCOUNT.displayName,
      role: GUEST_ACCOUNT.role,
      loginAt: Date.now(),
    }
    setUser(session)
    for (const kind of ['local', 'session']) {
      try {
        getStorage(kind)?.removeItem(SESSION_KEY)
      } catch {
        /* ignore */
      }
    }
    try {
      getStorage('local')?.setItem(SESSION_KEY, JSON.stringify(session))
    } catch {
      /* ignore */
    }
    return session
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    for (const kind of ['local', 'session']) {
      try {
        getStorage(kind)?.removeItem(SESSION_KEY)
      } catch {
        /* ignore */
      }
    }
  }, [])

  const value = useMemo(() => ({ user, login, loginGuest, logout }), [user, login, loginGuest, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用')
  return ctx
}
