import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'

const impactStats = [
  { label: 'Scholarships funded', value: '18', detail: '+3 this season' },
  { label: 'Clinics hosted', value: '42', detail: 'Mentored 310 youth' },
  { label: 'Prizes earned', value: '$8.4K', detail: 'Merch + travel credits' },
]

const upcoming = [
  {
    title: 'Sunset Links Charity Pro-Am',
    date: 'May 18',
    detail: 'Team up with LPGA pros to support local junior programs.',
  },
  {
    title: 'Green Jacket Studio Drop',
    date: 'June 02',
    detail: 'Members-only apparel capsule with 10% to hospital partners.',
  },
]

const getScoreFormDefaults = () => ({
  score: '',
  playedAt: new Date().toISOString().split('T')[0],
})

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

const formatDate = (value) => {
  if (!value) return 'Not recorded'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return dateFormatter.format(parsed)
}

const PLAN_PRICING = {
  monthly: 9.99,
  yearly: 99.99,
}

const formatCurrency = (value) => `£${Number(value ?? 0).toFixed(2)}`

export default function Dashboard({ session, onSignOut }) {
  const user = session?.user
  const userId = user?.id

  const [profile, setProfile] = useState(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [charity, setCharity] = useState(null)
  const [scores, setScores] = useState([])
  const [scoresLoading, setScoresLoading] = useState(true)

  const [scoreForm, setScoreForm] = useState(() => getScoreFormDefaults())
  const [scoreError, setScoreError] = useState('')
  const [scoreSubmitting, setScoreSubmitting] = useState(false)
  const [deletingScoreId, setDeletingScoreId] = useState(null)
  const [percentInput, setPercentInput] = useState(10)
  const [percentMessage, setPercentMessage] = useState('')
  const [savingPercent, setSavingPercent] = useState(false)
  const [drawEntryCount, setDrawEntryCount] = useState(0)
  const [drawEntryLoading, setDrawEntryLoading] = useState(true)
  const [prizeSummary, setPrizeSummary] = useState({ total: 0, statuses: {} })
  const [prizesLoading, setPrizesLoading] = useState(true)

  const fetchCharity = useCallback(async (charityId) => {
    if (!charityId) {
      setCharity(null)
      return
    }

    const { data, error } = await supabase.from('charities').select('id, name, description, image_url, featured').eq('id', charityId).single()

    if (error) {
      console.error('Unable to load charity', error.message)
      setCharity(null)
      return
    }

    setCharity(data)
  }, [])

  const fetchProfile = useCallback(async () => {
    if (!userId) return
    setProfileLoading(true)

    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()

    if (error) {
      console.error('Unable to load profile', error.message)
      setProfile(null)
      setCharity(null)
    } else {
      setProfile(data)
      if (data?.charity_id) {
        fetchCharity(data.charity_id)
      } else {
        setCharity(null)
      }
    }

    setProfileLoading(false)
  }, [userId, fetchCharity])

  const fetchScores = useCallback(async () => {
    if (!userId) return
    setScoresLoading(true)

    const { data, error } = await supabase
      .from('scores')
      .select('id, score, played_at, created_at')
      .eq('user_id', userId)
      .order('played_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(5)

    if (error) {
      console.error('Unable to load scores', error.message)
      setScores([])
    } else {
      setScores(data ?? [])
    }

    setScoresLoading(false)
  }, [userId])

  const fetchDrawEntries = useCallback(async () => {
    if (!userId) return
    setDrawEntryLoading(true)
    const { count, error } = await supabase
      .from('draw_entries')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)

    if (error) {
      console.error('Unable to load draw participation', error.message)
      setDrawEntryCount(0)
    } else {
      setDrawEntryCount(count ?? 0)
    }

    setDrawEntryLoading(false)
  }, [userId])

  const fetchPrizes = useCallback(async () => {
    if (!userId) return
    setPrizesLoading(true)
    const { data, error } = await supabase.from('prizes').select('amount, payout_status').eq('user_id', userId)

    if (error) {
      console.error('Unable to load prizes', error.message)
      setPrizeSummary({ total: 0, statuses: {} })
    } else {
      const total = (data ?? []).reduce((sum, row) => sum + Number(row.amount ?? 0), 0)
      const statuses = (data ?? []).reduce((acc, row) => {
        if (!row.payout_status) return acc
        acc[row.payout_status] = (acc[row.payout_status] || 0) + 1
        return acc
      }, {})
      setPrizeSummary({ total, statuses })
    }

    setPrizesLoading(false)
  }, [userId])

  useEffect(() => {
    if (!userId) return
    fetchProfile()
    fetchScores()
    fetchDrawEntries()
    fetchPrizes()
  }, [userId, fetchProfile, fetchScores, fetchDrawEntries, fetchPrizes])

  useEffect(() => {
    if (typeof profile?.charity_percent === 'number') {
      const nextValue = Math.min(100, Math.max(10, profile.charity_percent || 10))
      setPercentInput(nextValue)
    }
  }, [profile?.charity_percent])

  const handleScoreInputChange = (event) => {
    const { name, value } = event.target
    setScoreForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleScoreSubmit = async (event) => {
    event.preventDefault()
    if (!userId) return

    const numericScore = Number(scoreForm.score)
    if (!Number.isInteger(numericScore) || numericScore < 1 || numericScore > 45) {
      setScoreError('Score must be an integer between 1 and 45.')
      return
    }
    if (!scoreForm.playedAt) {
      setScoreError('Please select the date the round was played.')
      return
    }

    setScoreSubmitting(true)
    setScoreError('')

    const { data: existingScores, error: existingError } = await supabase
      .from('scores')
      .select('id, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })

    if (existingError) {
      setScoreError(existingError.message)
      setScoreSubmitting(false)
      return
    }

    if ((existingScores?.length ?? 0) >= 5) {
      const oldest = existingScores[0]
      const { error: deleteError } = await supabase.from('scores').delete().eq('id', oldest.id)
      if (deleteError) {
        setScoreError(deleteError.message)
        setScoreSubmitting(false)
        return
      }
    }

    const { error: insertError } = await supabase.from('scores').insert([
      {
        user_id: userId,
        score: numericScore,
        played_at: scoreForm.playedAt,
      },
    ])

    if (insertError) {
      setScoreError(insertError.message)
    } else {
      setScoreForm(getScoreFormDefaults())
      fetchScores()
    }

    setScoreSubmitting(false)
  }

  const handleDeleteScore = async (scoreId) => {
    if (!userId) return
    setScoreError('')
    setDeletingScoreId(scoreId)

    const { error } = await supabase.from('scores').delete().eq('id', scoreId).eq('user_id', userId)

    if (error) {
      setScoreError(error.message)
    } else {
      fetchScores()
    }

    setDeletingScoreId(null)
  }

  const sortedScores = useMemo(() => {
    return [...scores].sort((a, b) => {
      const aDate = new Date(a.played_at || a.created_at).getTime()
      const bDate = new Date(b.played_at || b.created_at).getTime()
      return bDate - aDate
    })
  }, [scores])

  const subscriptionStatus = profile?.subscription_status ?? 'inactive'
  const subscriptionPlan = profile?.subscription_plan ?? 'No plan selected'
  const renewalDate = profile?.renewal_date ? formatDate(profile.renewal_date) : 'Pending activation'
  const charityPercent = profile?.charity_percent ?? 0
  const planPrice = PLAN_PRICING[subscriptionPlan] ?? 0
  const contributionAmount = planPrice ? ((percentInput / 100) * planPrice).toFixed(2) : '0.00'
  const payoutStatusLine = useMemo(() => {
    const entries = Object.entries(prizeSummary.statuses)
    if (!entries.length) {
      return 'No payouts yet.'
    }
    return entries.map(([status, count]) => `${status}: ${count}`).join(' • ')
  }, [prizeSummary.statuses])

  const statusStyles =
    subscriptionStatus === 'active'
      ? 'bg-emerald-400/90 text-slate-950'
      : 'bg-white/10 text-slate-200 border border-white/15'

  const handlePercentInputChange = (event) => {
    setPercentInput(Number(event.target.value))
    setPercentMessage('')
  }

  const handlePercentSave = async () => {
    if (!userId) return
    setSavingPercent(true)
    setPercentMessage('')

    const { error } = await supabase.from('profiles').update({ charity_percent: percentInput }).eq('id', userId)

    if (error) {
      setPercentMessage(error.message)
    } else {
      setPercentMessage('Contribution preference updated.')
      fetchProfile()
    }

    setSavingPercent(false)
  }

  return (
    <div className="min-h-screen bg-slate-950 px-6 py-12 text-slate-100 md:px-10">
      <header className="mx-auto flex w-full max-w-6xl flex-col gap-6 rounded-4xl border border-white/10 bg-[radial-gradient(circle_at_top,_rgba(45,212,191,0.15),_transparent_55%)] p-8 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.5em] text-emerald-200/70">Dashboard</p>
          <h1 className="mt-3 text-4xl font-semibold text-white">
            Welcome back, {user?.user_metadata?.full_name || profile?.full_name || 'member'}.
          </h1>
          <p className="mt-2 max-w-2xl text-base text-slate-300">
            Track your charitable impact, keep your scores rolling, and stay ready for the next Digital Heroes drop.
          </p>
        </div>
        <div className="flex flex-col gap-3 text-right">
          <p className="text-sm text-slate-400">{user?.email}</p>
          <button
            onClick={onSignOut}
            className="inline-flex items-center justify-center rounded-full border border-white/20 px-5 py-2 text-sm font-semibold text-white transition hover:border-white/50"
          >
            Sign out
          </button>
        </div>
      </header>

      <section className="mx-auto mt-10 grid w-full max-w-6xl gap-6 lg:grid-cols-2">
        <article className="rounded-4xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-900/80 to-slate-900/40 p-8 shadow-[0_30px_90px_rgba(2,6,23,0.45)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.4em] text-emerald-200/70">Subscription status</p>
              <p className="mt-3 text-3xl font-semibold text-white">
                {profileLoading ? 'Loading...' : subscriptionStatus === 'active' ? 'Active' : 'Inactive'}
              </p>
            </div>
            <span className={`rounded-full px-4 py-1 text-sm font-semibold ${statusStyles}`}>
              {subscriptionStatus === 'active' ? 'Active member' : 'Activate plan'}
            </span>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.3em] text-emerald-100/70">Plan</p>
              <p className="mt-2 text-xl font-semibold text-white">{subscriptionPlan}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.3em] text-emerald-100/70">Renewal</p>
              <p className="mt-2 text-xl font-semibold text-white">{renewalDate}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs uppercase tracking-[0.3em] text-emerald-100/70">Contribution</p>
                <span className="text-sm font-semibold text-white">{percentInput}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={percentInput}
                onChange={handlePercentInputChange}
                className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-emerald-400"
              />
              <p className="mt-3 text-sm text-slate-300">
                {planPrice
                  ? `Charity amount: £${contributionAmount} / ${subscriptionPlan === 'yearly' ? 'year' : 'month'}`
                  : 'Select a plan to calculate your charity amount.'}
              </p>
              <button
                type="button"
                onClick={handlePercentSave}
                disabled={savingPercent || percentInput === charityPercent}
                className="mt-4 w-full rounded-xl bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingPercent ? 'Saving...' : 'Save preference'}
              </button>
              {percentMessage && (
                <p className={`mt-2 text-xs ${percentMessage.includes('updated') ? 'text-emerald-200' : 'text-rose-300'}`}>{percentMessage}</p>
              )}
            </div>
          </div>
        </article>

        <article className="rounded-4xl border border-white/10 bg-slate-900/70 p-8">
          <div className="flex flex-col gap-2">
            <p className="text-xs uppercase tracking-[0.4em] text-emerald-200/70">Your charity focus</p>
            <h2 className="text-3xl font-semibold text-white">{charity?.name || 'No charity selected'}</h2>
            <p className="text-sm text-slate-300">{charity?.description || 'Choose a cause to direct every round toward real impact.'}</p>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.3em] text-emerald-100/70">Draw participation</p>
              <p className="mt-2 text-lg font-semibold text-white">
                {drawEntryLoading ? 'Loading...' : `${drawEntryCount} draws entered`}
              </p>
              <p className="text-sm text-slate-400">Entries reflect rounds with 3+ matches.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.3em] text-emerald-100/70">Winnings overview</p>
              <p className="mt-2 text-lg font-semibold text-white">
                {prizesLoading ? 'Loading...' : `Total won: ${formatCurrency(prizeSummary.total)}`}
              </p>
              <p className="text-sm text-slate-400">
                {prizesLoading ? 'Reviewing payouts...' : payoutStatusLine}
              </p>
            </div>
          </div>
        </article>
      </section>

      <section className="mx-auto mt-10 grid w-full max-w-6xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <article className="rounded-4xl border border-white/10 bg-slate-900/80 p-8 shadow-[0_20px_70px_rgba(2,6,23,0.5)]">
          <div className="flex flex-col gap-3">
            <p className="text-xs uppercase tracking-[0.4em] text-emerald-200/70">Score log</p>
            <h2 className="text-3xl font-semibold text-white">Track your last five rounds</h2>
            <p className="text-sm text-slate-400">We keep the freshest five Stableford submissions on file. Oldest scores roll off automatically.</p>
          </div>

          <form className="mt-8 grid gap-4 md:grid-cols-[1fr_1fr_auto]" onSubmit={handleScoreSubmit}>
            <label className="text-sm font-medium text-slate-200">
              Score (1-45)
              <input
                type="number"
                name="score"
                min={1}
                max={45}
                step={1}
                inputMode="numeric"
                value={scoreForm.score}
                onChange={handleScoreInputChange}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-base text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
                placeholder="34"
              />
            </label>
            <label className="text-sm font-medium text-slate-200">
              Played on
              <input
                type="date"
                name="playedAt"
                value={scoreForm.playedAt}
                onChange={handleScoreInputChange}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-base text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
              />
            </label>
            <button
              type="submit"
              disabled={scoreSubmitting}
              className="mt-6 inline-flex items-center justify-center rounded-2xl bg-emerald-400 px-6 py-3 text-base font-semibold text-slate-950 transition hover:-translate-y-0.5 hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60 md:mt-auto"
            >
              {scoreSubmitting ? 'Saving...' : 'Add score'}
            </button>
          </form>

          {scoreError && <p className="mt-4 text-sm text-rose-300" aria-live="polite">{scoreError}</p>}

          <div className="mt-8 space-y-4">
            {scoresLoading ? (
              <p className="text-sm text-slate-400">Loading your latest rounds...</p>
            ) : sortedScores.length === 0 ? (
              <p className="text-sm text-slate-400">No rounds logged yet. Share your first score to unlock insights.</p>
            ) : (
              sortedScores.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 p-4"
                >
                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-emerald-100/70">{formatDate(item.played_at || item.created_at)}</p>
                    <p className="mt-1 text-xl font-semibold text-white">Score: {item.score}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteScore(item.id)}
                    disabled={deletingScoreId === item.id}
                    className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:border-rose-300 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deletingScoreId === item.id ? 'Deleting...' : 'Delete'}
                  </button>
                </div>
              ))
            )}
          </div>
        </article>

        <div className="space-y-6">
          <article className="rounded-4xl border border-white/10 bg-slate-900/70 p-8">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-white">Upcoming drops & events</h2>
              <span className="text-sm text-slate-400">Curated for you</span>
            </div>
            <div className="mt-6 space-y-4">
              {upcoming.map((item) => (
                <div key={item.title} className="rounded-2xl border border-white/5 bg-white/5 p-4">
                  <p className="text-xs uppercase tracking-[0.4em] text-emerald-200/70">{item.date}</p>
                  <p className="mt-2 text-xl font-semibold text-white">{item.title}</p>
                  <p className="text-sm text-slate-300">{item.detail}</p>
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-4xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/20 via-emerald-400/10 to-transparent p-8">
            <p className="text-xs uppercase tracking-[0.4em] text-emerald-200/70">Impact tracker</p>
            <h2 className="mt-4 text-3xl font-semibold text-white">$42,700 donated this season</h2>
            <p className="mt-3 text-base text-slate-200">
              Members voted to split the latest fund between hospital partners (60%), adaptive golf clinics (30%), and scholarship
              stipends (10%).
            </p>
            <div className="mt-6 space-y-3 text-sm text-slate-100">
              <div className="flex items-center justify-between">
                <span>Hospital partners</span>
                <span>60%</span>
              </div>
              <div className="h-2 rounded-full bg-white/10">
                <div className="h-full rounded-full bg-emerald-400" style={{ width: '60%' }}></div>
              </div>
              <div className="flex items-center justify-between">
                <span>Adaptive clinics</span>
                <span>30%</span>
              </div>
              <div className="h-2 rounded-full bg-white/10">
                <div className="h-full rounded-full bg-emerald-200" style={{ width: '30%' }}></div>
              </div>
              <div className="flex items-center justify-between">
                <span>Scholarships</span>
                <span>10%</span>
              </div>
              <div className="h-2 rounded-full bg-white/10">
                <div className="h-full rounded-full bg-slate-100" style={{ width: '10%' }}></div>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className="mx-auto mt-10 grid w-full max-w-6xl gap-6 md:grid-cols-3">
        {impactStats.map((item) => (
          <article key={item.label} className="rounded-3xl border border-white/5 bg-white/5 p-6">
            <p className="text-xs uppercase tracking-[0.3em] text-emerald-200/70">{item.label}</p>
            <p className="mt-4 text-4xl font-semibold text-white">{item.value}</p>
            <p className="text-sm text-slate-400">{item.detail}</p>
          </article>
        ))}
      </section>
    </div>
  )
}
