import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext.jsx'
import { RequireAuth } from './components/AppShell.jsx'
import LoginPage from './pages/LoginPage.jsx'
import HomePage from './pages/HomePage.jsx'
import SectionPage from './pages/SectionPage.jsx'
import ProblemDetail from './pages/ProblemDetail.jsx'

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<RequireAuth />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/section/:sectionId" element={<SectionPage />} />
            <Route path="/section/:sectionId/:bookId" element={<SectionPage />} />
            <Route path="/section/:sectionId/:bookId/:nodeId" element={<SectionPage />} />
            <Route path="/problem/:id" element={<ProblemDetail />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  )
}
