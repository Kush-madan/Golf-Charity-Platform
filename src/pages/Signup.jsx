import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ensureProfileForUser } from '../lib/profile'
import { supabase } from '../lib/supabase'

const initialState = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
}

export default function Signup({ onAuthSuccess }) {
  const [form, setForm] = useState(initialState)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const navigate = useNavigate()

  const handleChange = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }))
  }

  const validate = () => {
    if (!form.fullName.trim()) {
      return 'Please share your full name so we can personalize your experience.'
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      return 'Please enter a valid email address.'
    }
    if (form.password.length < 8) {
      return 'Password must be at least 8 characters.'
    }
    if (form.password !== form.confirmPassword) {
      return 'Passwords do not match.'
    }
    return ''
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }

    setLoading(true)
    setError('')
    setInfo('')

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: {
          full_name: form.fullName,
        },
      },
    })

    setLoading(false)

    if (signUpError) {
      setError(signUpError.message)
      return
    }

    if (data?.user) {
      const { error: profileError } = await ensureProfileForUser({
        userId: data.user.id,
        fullName: form.fullName,
      })

      if (profileError) {
        console.error('Profile creation failed:', profileError.message)
      }
    }

    if (data.session) {
      onAuthSuccess?.(data.session)
      navigate('/dashboard', { replace: true })
    } else {
      setInfo('Check your inbox to confirm your email, then come back to log in.')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-16 text-slate-100">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-[2.5rem] border border-white/10 bg-gradient-to-br from-slate-900/80 via-slate-900/60 to-slate-900/30 p-12 shadow-[0_30px_90px_rgba(2,6,23,0.55)] backdrop-blur">
        <div className="absolute inset-0 -z-10 opacity-70" aria-hidden="true">
          <div className="absolute -top-32 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-emerald-400/40 blur-[120px]"></div>
        </div>

        <p className="text-xs uppercase tracking-[0.4em] text-emerald-200/70">Charity-first golf</p>
        <h1 className="mt-4 text-4xl font-semibold text-white">Create your Digital Heroes profile</h1>
        <p className="mt-3 text-base text-slate-300">
          Unlock curated tournaments, surprise drops, and measurable charitable impact with every round you play.
        </p>

        <form className="mt-10 grid gap-6 md:grid-cols-2" onSubmit={handleSubmit}>
          <label className="text-sm font-medium text-slate-200">
            Full name
            <input
              type="text"
              name="fullName"
              value={form.fullName}
              onChange={handleChange}
              className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-base text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
              placeholder="Jordan Walker"
            />
          </label>

          <label className="text-sm font-medium text-slate-200">
            Email address
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-base text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
              placeholder="you@email.com"
            />
          </label>

          <label className="text-sm font-medium text-slate-200">
            Create password
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-base text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
              placeholder="••••••••"
            />
          </label>

          <label className="text-sm font-medium text-slate-200">
            Confirm password
            <input
              type="password"
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={handleChange}
              className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-base text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
              placeholder="••••••••"
            />
          </label>

          {error && <p className="text-sm text-rose-300 md:col-span-2">{error}</p>}
          {info && <p className="text-sm text-emerald-300 md:col-span-2">{info}</p>}

          <button
            type="submit"
            disabled={loading}
            className="md:col-span-2 flex items-center justify-center rounded-2xl bg-emerald-400 px-6 py-3 text-base font-semibold text-slate-900 transition hover:-translate-y-0.5 hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Creating magic...' : 'Start supporting now'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Already a member?{' '}
          <Link to="/login" className="font-semibold text-emerald-300 hover:text-emerald-200">
            Log in
          </Link>
        </p>
      </div>
    </div>
  )
}
