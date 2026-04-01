import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'

const statusCopy = {
  pending: 'Pending draw',
  simulated: 'Simulated – awaiting publication',
  published: 'Published',
}

const buildMonthKey = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

const getNextDrawDate = () => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0)
}

const getCountdownParts = () => {
  const target = getNextDrawDate().getTime()
  const now = Date.now()
  const diff = Math.max(0, target - now)
  const seconds = Math.floor(diff / 1000)
  const days = Math.floor(seconds / (60 * 60 * 24))
  const hours = Math.floor((seconds % (60 * 60 * 24)) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainingSeconds = seconds % 60
  return { days, hours, minutes, seconds: remainingSeconds }
}

const formatCurrency = (value) => `£${Number(value ?? 0).toFixed(2)}`

export default function Draw({ session }) {
  const userId = session?.user?.id
  const [draw, setDraw] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [entry, setEntry] = useState(null)
  const [prize, setPrize] = useState(null)
  const [entryLoading, setEntryLoading] = useState(true)

  const [countdown, setCountdown] = useState(getCountdownParts())

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(getCountdownParts())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    async function loadDraw() {
      setLoading(true)
      setError('')
      const monthKey = buildMonthKey()
      const { data, error: drawError } = await supabase
        .from('draws')
        .select('*')
        .eq('month', monthKey)
        .limit(1)

      if (drawError) {
        setError(drawError.message)
        setDraw(null)
      } else {
        setDraw(data?.[0] || null)
      }

      setLoading(false)
    }

    loadDraw()
  }, [])

  useEffect(() => {
    if (!draw?.id || !userId) {
      setEntry(null)
      setPrize(null)
      return
    }

    async function loadUserResults() {
      setEntryLoading(true)

      const [entryResponse, prizeResponse] = await Promise.all([
        supabase
          .from('draw_entries')
          .select('matched')
          .eq('draw_id', draw.id)
          .eq('user_id', userId)
          .maybeSingle(),
        supabase
          .from('prizes')
          .select('tier, amount, payout_status')
          .eq('draw_id', draw.id)
          .eq('user_id', userId)
          .maybeSingle(),
      ])

      if (entryResponse.error) {
        console.error('Unable to load draw entry', entryResponse.error.message)
      }
      if (prizeResponse.error) {
        console.error('Unable to load prize data', prizeResponse.error.message)
      }

      setEntry(entryResponse.data || null)
      setPrize(prizeResponse.data || null)
      setEntryLoading(false)
    }

    loadUserResults()
  }, [draw?.id, userId])

  const winningNumbersDisplay = useMemo(() => {
    if (!draw?.winning_numbers?.length) return 'TBA'
    return draw.winning_numbers.map((num) => String(num).padStart(2, '0')).join(' • ')
  }, [draw?.winning_numbers])

  const drawMonthLabel = useMemo(() => {
    if (!draw?.month) return ''
    const [year, month] = draw.month.split('-').map(Number)
    const date = new Date(year, (month || 1) - 1)
    return date.toLocaleString('en-GB', { month: 'long', year: 'numeric' })
  }, [draw?.month])

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12 text-slate-100 md:px-10">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="text-center">
          <p className="text-xs uppercase tracking-[0.4em] text-emerald-200/70">Monthly Draw</p>
          <h1 className="mt-3 text-4xl font-semibold text-white">{drawMonthLabel || 'Current draw'}</h1>
          <p className="mt-3 text-base text-slate-300">
            Stableford scores become lottery entries. Once published, compare your numbers to see if you unlocked the charity jackpot.
          </p>
        </header>

        {error && <p className="rounded-3xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</p>}

        <section className="grid gap-6 md:grid-cols-2">
          <article className="rounded-4xl border border-white/10 bg-slate-900/70 p-8 shadow-[0_30px_90px_rgba(2,6,23,0.5)]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-emerald-200/70">Draw status</p>
                <p className="mt-2 text-3xl font-semibold text-white">
                  {loading ? 'Loading...' : statusCopy[draw?.status] || 'Not scheduled'}
                </p>
              </div>
              <span className="rounded-full border border-white/20 px-4 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-white">
                {draw?.status || 'pending'}
              </span>
            </div>
            <div className="mt-8 rounded-3xl border border-white/10 bg-white/5 p-6">
              <p className="text-xs uppercase tracking-[0.3em] text-emerald-100/70">Winning numbers</p>
              <p className="mt-3 text-3xl font-semibold text-white">
                {draw?.status === 'published' ? winningNumbersDisplay : 'Hidden until publication'}
              </p>
              <p className="mt-4 text-sm text-slate-400">
                Jackpot amount: {draw?.jackpot_amount ? formatCurrency(draw.jackpot_amount) : 'Announced on publish'}
              </p>
            </div>
          </article>

          <article className="rounded-4xl border border-white/10 bg-slate-900/60 p-8">
            <p className="text-xs uppercase tracking-[0.3em] text-emerald-200/70">Your result</p>
            {draw?.status !== 'published' ? (
              <p className="mt-4 text-base text-slate-300">
                We will reveal your matches and prize status as soon as the draw is published.
              </p>
            ) : entryLoading ? (
              <p className="mt-4 text-base text-slate-300">Loading your entry...</p>
            ) : entry ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <p className="text-sm text-slate-300">Matches</p>
                  <p className="text-3xl font-semibold text-white">{entry.matched} numbers</p>
                </div>
                {prize ? (
                  <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4">
                    <p className="text-sm text-emerald-200">Prize</p>
                    <p className="text-3xl font-semibold text-white">{formatCurrency(prize.amount)}</p>
                    <p className="text-sm text-slate-100">Payout status: {prize.payout_status}</p>
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">No prize assigned yet. Stay tuned for final verification.</p>
                )}
              </div>
            ) : (
              <p className="mt-4 text-base text-slate-300">You did not have 3+ matches this month. Log more rounds to boost your odds.</p>
            )}
          </article>
        </section>

        <section className="rounded-4xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-900/70 to-slate-900/40 p-8">
          <p className="text-xs uppercase tracking-[0.3em] text-emerald-200/70">Next draw countdown</p>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {['days', 'hours', 'minutes', 'seconds'].map((unit) => (
              <div key={unit} className="rounded-3xl border border-white/10 bg-white/5 p-4 text-center">
                <p className="text-4xl font-semibold text-white">{String(countdown[unit]).padStart(2, '0')}</p>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{unit}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm text-slate-300">
            Next draw locks on {getNextDrawDate().toLocaleDateString('en-GB', { weekday: 'long', month: 'long', day: 'numeric' })}. Keep submitting scores and updating your plan to stay eligible.
          </p>
        </section>
      </div>
    </main>
  )
}
