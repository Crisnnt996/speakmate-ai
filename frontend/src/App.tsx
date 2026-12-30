import { useCallback, useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom'
import { ErrorNotice } from './components/ErrorNotice'
import { AuthPage } from './pages/AuthPage'
import { HomePage } from './pages/HomePage'
import { ProfilePage } from './pages/ProfilePage'
import { ProgressPage } from './pages/ProgressPage'
import { PronunciationPage } from './pages/PronunciationPage'
import { ReportPage } from './pages/ReportPage'
import { ReviewPage } from './pages/ReviewPage'
import { RoomPage } from './pages/RoomPage'
import { api, type User } from './services/api'
import { getErrorCode, getErrorMessage } from './services/apiClient'
import { UserContext } from './services/userContext'

export default function App() {
  // undefined: chưa biết; null: chưa đăng nhập.
  const [user, setUser] = useState<User | null>()
  const [error, setError] = useState('')

  const load = useCallback(() => {
    api.me().then(setUser, (reason) => {
      if (getErrorCode(reason) === 'UNAUTHENTICATED') setUser(null)
      else setError(getErrorMessage(reason))
    })
  }, [])
  useEffect(load, [load])
  const state = useMemo(() => (user ? { user, setUser } : null), [user])

  if (user === undefined) {
    return (
      <main className="page">
        {error ? (
          <ErrorNotice
            message={error}
            onRetry={() => {
              setError('')
              load()
            }}
          />
        ) : (
          <p role="status">Đang tải…</p>
        )}
      </main>
    )
  }
  if (!state) return <AuthPage onDone={load} />

  return (
    <UserContext value={state}>
      <BrowserRouter>
        <Routes>
          <Route path="sessions/:id" element={<RoomPage />} />
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="sessions/:id/report" element={<ReportPage />} />
            <Route path="pronunciation" element={<PronunciationPage />} />
            <Route path="review" element={<ReviewPage />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </UserContext>
  )
}

const links = [
  ['/', 'Hội thoại'],
  ['/pronunciation', 'Phát âm'],
  ['/review', 'Ôn tập'],
  ['/progress', 'Tiến bộ'],
  ['/profile', 'Hồ sơ'],
] as const

function Layout() {
  return (
    <>
      <header className="topbar">
        <NavLink to="/" className="brand">
          SpeakMate <b>AI</b>
        </NavLink>
        <nav aria-label="Trang chính">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end>
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  )
}
