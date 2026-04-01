import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AdminRoute from './components/AdminRoute.jsx'
import Navbar from './components/Navbar.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import { supabase } from './lib/supabase.js'
import Admin from './pages/Admin.jsx'
import Charities from './pages/Charities.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Draw from './pages/Draw.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import Subscribe from './pages/Subscribe.jsx'

function App() {
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [profile, setProfile] = useState(null)
  const [profileLoading, setProfileLoading] = useState(false)

  useEffect(() => {
    let isMounted = true

    async function bootstrapSession() {
      try {
        const { data, error } = await supabase.auth.getSession()
        if (!isMounted) return
        if (error) {
          console.error('Unable to fetch session', error.message)
        }
        setSession(data.session)
      } finally {
        if (isMounted) {
          setAuthLoading(false)
        }
      }
    }

    bootstrapSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      setAuthLoading(false)
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let isMounted = true
    const userId = session?.user?.id

    if (!userId) {
      setProfile(null)
      setProfileLoading(false)
      return () => {
        isMounted = false
      }
    }

    async function loadProfile() {
      setProfileLoading(true)
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()

      if (!isMounted) {
        return
      }

      if (error) {
        console.error('Unable to load profile', error.message)
        setProfile(null)
      } else {
        setProfile(data)
      }

      setProfileLoading(false)
    }

    loadProfile()

    return () => {
      isMounted = false
    }
  }, [session?.user?.id])

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
  }

  return (
    <BrowserRouter>
      <Navbar session={session} profile={profile} />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login onAuthSuccess={setSession} />} />
        <Route path="/signup" element={<Signup onAuthSuccess={setSession} />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute session={session} isLoading={authLoading}>
              <Dashboard session={session} onSignOut={handleSignOut} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/charities"
          element={
            <ProtectedRoute session={session} isLoading={authLoading}>
              <Charities session={session} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/subscribe"
          element={
            <ProtectedRoute session={session} isLoading={authLoading}>
              <Subscribe session={session} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/draw"
          element={
            <ProtectedRoute session={session} isLoading={authLoading}>
              <Draw session={session} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <AdminRoute session={session} profile={profile} isLoading={authLoading || profileLoading}>
              <Admin session={session} profile={profile} />
            </AdminRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
