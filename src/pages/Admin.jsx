import { useEffect, useMemo, useState } from 'react'
import { runDraw } from '../lib/drawEngine'
import { supabase } from '../lib/supabase'

const PLAN_PRICES = {
  monthly: 9.99,
  yearly: 99.99,
}

const DRAW_MONTH_KEY = '2026-04'
const DRAW_MONTH_LABEL = 'April 2026'

const tabs = [
  { id: 'users', label: 'Users' },
  { id: 'draws', label: 'Draw management' },
  { id: 'charities', label: 'Charities' },
  { id: 'winners', label: 'Winners' },
  { id: 'analytics', label: 'Analytics' },
]

const formatCurrency = (value) => `£${Number(value ?? 0).toFixed(2)}`

export default function Admin() {
  const [activeTab, setActiveTab] = useState('users')

  const [users, setUsers] = useState([])
  const [usersLoading, setUsersLoading] = useState(true)
  const [usersError, setUsersError] = useState('')

  const [drawRecord, setDrawRecord] = useState(null)
  const [drawEntries, setDrawEntries] = useState([])
  const [drawLoading, setDrawLoading] = useState(false)
  const [drawMessage, setDrawMessage] = useState('')

  const [charities, setCharities] = useState([])
  const [charitiesLoading, setCharitiesLoading] = useState(true)
  const [charityForm, setCharityForm] = useState({ name: '', description: '', featured: false })
  const [charityFeedback, setCharityFeedback] = useState('')

  const [prizes, setPrizes] = useState([])
  const [prizesLoading, setPrizesLoading] = useState(true)

  const [drawCount, setDrawCount] = useState(0)

  useEffect(() => {
    loadUsers()
    loadDrawData()
    loadCharities()
    loadPrizes()
    loadDrawCount()
  }, [])

  const analytics = useMemo(() => {
    const activeSubscribers = users.filter((profile) => profile.subscription_status === 'active')
    const totalCharityContributions = activeSubscribers.reduce((sum, profile) => {
      const planPrice = PLAN_PRICES[profile.subscription_plan] || 0
      const percent = Number(profile.charity_percent ?? 0) / 100
      return sum + planPrice * percent
    }, 0)

    const totalPrizePool = prizes.reduce((sum, prize) => sum + Number(prize.amount ?? 0), 0)

    return {
      activeSubscribers: activeSubscribers.length,
      totalCharityContributions,
      totalPrizePool,
      drawCount,
      winnersCount: prizes.length,
    }
  }, [users, prizes, drawCount])

  async function loadUsers() {
    setUsersLoading(true)
    setUsersError('')

    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, subscription_status, subscription_plan, charity_percent, is_admin, renewal_date')
      .order('created_at', { ascending: false })

    if (error) {
      setUsersError(error.message)
      setUsers([])
    } else {
      setUsers(data ?? [])
    }

    setUsersLoading(false)
  }

  async function loadDrawData() {
    setDrawLoading(true)
    setDrawMessage('')

    const { data, error } = await supabase.from('draws').select('*').order('created_at', { ascending: false }).limit(1)

    if (error) {
      console.error('Unable to load draw data', error.message)
      setDrawRecord(null)
      setDrawEntries([])
      setDrawLoading(false)
      return
    }

    const record = data?.[0] ?? null
    setDrawRecord(record)
    setDrawLoading(false)

    if (record?.id) {
      loadDrawEntries(record.id)
    } else {
      setDrawEntries([])
    }
  }

  async function loadDrawEntries(drawId) {
    const { data, error } = await supabase
      .from('draw_entries')
      .select('id, matched, created_at, user:profiles(full_name)')
      .eq('draw_id', drawId)
      .order('matched', { ascending: false })

    if (error) {
      console.error('Unable to load draw entries', error.message)
      setDrawEntries([])
    } else {
      setDrawEntries(data ?? [])
    }
  }

  async function loadCharities() {
    setCharitiesLoading(true)
    const { data, error } = await supabase
      .from('charities')
      .select('id, name, description, featured')
      .order('featured', { ascending: false })
      .order('name', { ascending: true })

    if (error) {
      console.error('Unable to load charities', error.message)
      setCharities([])
    } else {
      setCharities(data ?? [])
    }

    setCharitiesLoading(false)
  }

  async function loadPrizes() {
    setPrizesLoading(true)
    const { data, error } = await supabase
      .from('prizes')
      .select('id, draw_id, user_id, tier, amount, payout_status, created_at, user:profiles(full_name)')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Unable to load prizes', error.message)
      setPrizes([])
    } else {
      setPrizes(data ?? [])
    }

    setPrizesLoading(false)
  }

  async function loadDrawCount() {
    const { data, error } = await supabase.from('draws').select('id')
    if (error) {
      console.error('Unable to load draw statistics', error.message)
      setDrawCount(0)
    } else {
      setDrawCount(data?.length ?? 0)
    }
  }

  async function handleToggleSubscription(profile) {
    const nextStatus = profile.subscription_status === 'active' ? 'inactive' : 'active'
    const { error } = await supabase
      .from('profiles')
      .update({ subscription_status: nextStatus })
      .eq('id', profile.id)

    if (error) {
      alert(error.message)
      return
    }

    loadUsers()
  }

  async function handleDeleteUser(profile) {
    if (!window.confirm(`Delete ${profile.full_name || 'this user'}?`)) {
      return
    }
    const { error } = await supabase.from('profiles').delete().eq('id', profile.id)
    if (error) {
      alert(error.message)
      return
    }
    loadUsers()
  }

  async function handleCreateDraw() {
    const { error } = await supabase
      .from('draws')
      .insert([{ month: DRAW_MONTH_KEY, status: 'pending', winning_numbers: [], jackpot_amount: null }])

    if (error) {
      setDrawMessage(error.message)
      return
    }

    setDrawMessage(`${DRAW_MONTH_LABEL} draw created.`)
    loadDrawData()
    loadDrawCount()
  }

  async function handleRunSimulation() {
    if (!drawRecord?.id) {
      setDrawMessage('Create the draw before running simulation.')
      return
    }

    setDrawLoading(true)
    const result = await runDraw(drawRecord.id)

    if (result?.error) {
      setDrawMessage(result.error.message)
    } else {
      const numbers = (result?.winningNumbers || []).map((num) => String(num).padStart(2, '0')).join(' • ')
      setDrawMessage(`Simulation complete. Numbers: ${numbers || 'N/A'}. Entries: ${result?.entriesInserted ?? 0}. Prizes: ${
        result?.prizesInserted ?? 0
      }`)
      loadDrawData()
      loadPrizes()
    }

    setDrawLoading(false)
  }

  async function handlePublishDraw() {
    if (!drawRecord?.id) {
      setDrawMessage('No draw available to publish.')
      return
    }

    const { error } = await supabase.from('draws').update({ status: 'published' }).eq('id', drawRecord.id)

    if (error) {
      setDrawMessage(error.message)
      return
    }

    setDrawMessage('Draw published for members.')
    loadDrawData()
  }

  async function handleCharitySubmit(event) {
    event.preventDefault()
    if (!charityForm.name.trim()) {
      setCharityFeedback('Name is required.')
      return
    }

    const payload = {
      name: charityForm.name.trim(),
      description: charityForm.description.trim(),
      featured: charityForm.featured,
    }

    const { error } = await supabase.from('charities').insert([payload])

    if (error) {
      setCharityFeedback(error.message)
      return
    }

    setCharityFeedback('Charity added.')
    setCharityForm({ name: '', description: '', featured: false })
    loadCharities()
  }

  async function handleDeleteCharity(charity) {
    if (!window.confirm(`Remove ${charity.name}?`)) {
      return
    }

    const { error } = await supabase.from('charities').delete().eq('id', charity.id)

    if (error) {
      alert(error.message)
      return
    }

    loadCharities()
  }

  async function handleToggleFeatured(charity) {
    const { error } = await supabase.from('charities').update({ featured: !charity.featured }).eq('id', charity.id)

    if (error) {
      alert(error.message)
      return
    }

    loadCharities()
  }

  async function handleMarkPayout(prize) {
    const { error } = await supabase.from('prizes').update({ payout_status: 'paid' }).eq('id', prize.id)
    if (error) {
      alert(error.message)
      return
    }
    loadPrizes()
  }

  const winningNumbersDisplay = drawRecord?.winning_numbers?.length
    ? drawRecord.winning_numbers.map((num) => String(num).padStart(2, '0')).join(' • ')
    : 'Not generated'

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100 md:px-10">
      <header className="mx-auto max-w-6xl space-y-3">
        <p className="text-xs uppercase tracking-[0.4em] text-emerald-200/70">Admin control</p>
        <h1 className="text-4xl font-semibold text-white">Operations & intelligence</h1>
        <p className="text-base text-slate-300">
          Manage members, curate charities, and orchestrate monthly draws without leaving this pane.
        </p>
      </header>

      <div className="mx-auto mt-8 flex max-w-6xl flex-wrap gap-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] transition ${
              activeTab === tab.id
                ? 'border-emerald-400/70 bg-emerald-400/10 text-emerald-200'
                : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/30 '
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="mx-auto mt-8 max-w-6xl">
        {activeTab === 'users' && (
          <article className="rounded-4xl border border-white/10 bg-slate-900/70 p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold text-white">Member ledger</h2>
                <p className="text-sm text-slate-400">Toggle plans, audit contributions, and remove dormant profiles.</p>
              </div>
              <span className="text-xs uppercase tracking-[0.3em] text-slate-500">
                {usersLoading ? 'Loading users...' : `${users.length} profiles`}
              </span>
            </div>
            {usersError && <p className="mt-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{usersError}</p>}
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-xs uppercase tracking-[0.3em] text-slate-400">
                  <tr>
                    <th className="pb-3">Name</th>
                    <th className="pb-3">Email</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Plan</th>
                    <th className="pb-3">Charity %</th>
                    <th className="pb-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {usersLoading ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        Loading roster...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        No members found.
                      </td>
                    </tr>
                  ) : (
                    users.map((profile) => (
                      <tr key={profile.id} className="text-slate-100">
                        <td className="py-3">
                          <p className="font-semibold">{profile.full_name || 'Unnamed member'}</p>
                          <p className="text-xs text-slate-500">ID: {profile.id.slice(0, 8)}...</p>
                        </td>
                        <td className="py-3 text-slate-300">Email unavailable</td>
                        <td className="py-3 capitalize">{profile.subscription_status || 'inactive'}</td>
                        <td className="py-3 capitalize">{profile.subscription_plan || '—'}</td>
                        <td className="py-3">{profile.charity_percent ?? 0}%</td>
                        <td className="py-3">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleSubscription(profile)}
                              className="rounded-full border border-emerald-400/40 px-3 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-400/10"
                            >
                              {profile.subscription_status === 'active' ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(profile)}
                              className="rounded-full border border-rose-400/40 px-3 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-400/10"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </article>
        )}

        {activeTab === 'draws' && (
          <article className="space-y-6 rounded-4xl border border-white/10 bg-slate-900/70 p-6">
            <header className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-white">Draw command center</h2>
                <p className="text-sm text-slate-400">Spin up the monthly pot, simulate winners, and take the draw live.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleCreateDraw}
                  className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-white hover:border-white/50"
                >
                  Create {DRAW_MONTH_LABEL} Draw
                </button>
                <button
                  type="button"
                  onClick={handleRunSimulation}
                  className="rounded-full bg-emerald-400 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-slate-950 hover:bg-emerald-300"
                  disabled={drawLoading}
                >
                  {drawLoading ? 'Simulating...' : 'Run Simulation'}
                </button>
                <button
                  type="button"
                  onClick={handlePublishDraw}
                  className="rounded-full border border-emerald-400/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-emerald-200 hover:bg-emerald-400/10"
                >
                  Publish Draw
                </button>
              </div>
            </header>
            {drawMessage && <p className="rounded-3xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200">{drawMessage}</p>}
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.3em] text-emerald-200/70">Current draw</p>
                {drawRecord ? (
                  <div className="mt-3 space-y-2 text-sm text-slate-300">
                    <p>Status: <span className="font-semibold text-white">{drawRecord.status}</span></p>
                    <p>Month: {drawRecord.month}</p>
                    <p>Winning numbers: {winningNumbersDisplay}</p>
                    <p>Jackpot: {drawRecord.jackpot_amount ? formatCurrency(drawRecord.jackpot_amount) : 'TBD'}</p>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-slate-400">No draw created yet.</p>
                )}
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.3em] text-emerald-200/70">Simulation winners</p>
                <div className="mt-3 max-h-60 space-y-3 overflow-y-auto">
                  {drawEntries.length === 0 ? (
                    <p className="text-sm text-slate-400">Run the simulation to populate winners.</p>
                  ) : (
                    drawEntries.map((entry) => (
                      <div key={entry.id} className="rounded-2xl border border-white/10 bg-slate-900/70 p-3">
                        <p className="text-sm font-semibold text-white">{entry.user?.full_name || 'Member'}</p>
                        <p className="text-xs text-slate-400">Matches: {entry.matched}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </article>
        )}

        {activeTab === 'charities' && (
          <article className="space-y-6 rounded-4xl border border-white/10 bg-slate-900/70 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-white">Charity partners</h2>
                <p className="text-sm text-slate-400">Spotlight featured programs or introduce new beneficiaries.</p>
              </div>
              <span className="text-xs uppercase tracking-[0.3em] text-slate-500">
                {charitiesLoading ? 'Loading...' : `${charities.length} listings`}
              </span>
            </div>
            <form onSubmit={handleCharitySubmit} className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-4 md:grid-cols-[1fr_1fr_auto]">
              <input
                type="text"
                placeholder="Charity name"
                value={charityForm.name}
                onChange={(event) => setCharityForm((prev) => ({ ...prev, name: event.target.value }))}
                className="rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                placeholder="Short description"
                value={charityForm.description}
                onChange={(event) => setCharityForm((prev) => ({ ...prev, description: event.target.value }))}
                className="rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none focus:border-emerald-400"
              />
              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={charityForm.featured}
                  onChange={(event) => setCharityForm((prev) => ({ ...prev, featured: event.target.checked }))}
                  className="h-4 w-4 rounded border-white/20 bg-slate-950"
                />
                Featured
              </label>
              <button
                type="submit"
                className="rounded-2xl bg-emerald-400 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-300 md:col-span-3"
              >
                Add charity
              </button>
              {charityFeedback && <p className="text-sm text-slate-200 md:col-span-3">{charityFeedback}</p>}
            </form>
            <div className="grid gap-4 md:grid-cols-2">
              {charities.length === 0 ? (
                <div className="rounded-3xl border border-white/10 bg-white/5 p-6 text-sm text-slate-400">No charities yet.</div>
              ) : (
                charities.map((charity) => (
                  <div key={charity.id} className="rounded-3xl border border-white/10 bg-white/5 p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-lg font-semibold text-white">{charity.name}</p>
                        <p className="text-sm text-slate-300">{charity.description}</p>
                      </div>
                      {charity.featured && (
                        <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-emerald-200">
                          Featured
                        </span>
                      )}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-[0.3em]">
                      <button
                        type="button"
                        onClick={() => handleToggleFeatured(charity)}
                        className="rounded-full border border-emerald-400/40 px-3 py-1 text-emerald-200 hover:bg-emerald-400/10"
                      >
                        Toggle featured
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCharity(charity)}
                        className="rounded-full border border-rose-400/40 px-3 py-1 text-rose-200 hover:bg-rose-400/10"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </article>
        )}

        {activeTab === 'winners' && (
          <article className="space-y-6 rounded-4xl border border-white/10 bg-slate-900/70 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-white">Payout queue</h2>
              <span className="text-xs uppercase tracking-[0.3em] text-slate-500">
                {prizesLoading ? 'Loading prizes...' : `${prizes.length} payouts`}
              </span>
            </div>
            <div className="space-y-3">
              {prizesLoading ? (
                <p className="text-sm text-slate-400">Harvesting prize data...</p>
              ) : prizes.length === 0 ? (
                <p className="text-sm text-slate-400">No prize claims logged yet.</p>
              ) : (
                prizes.map((prize) => (
                  <div key={prize.id} className="rounded-3xl border border-white/10 bg-white/5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-lg font-semibold text-white">{prize.user?.full_name || 'Member'} · Tier {prize.tier}</p>
                        <p className="text-sm text-slate-400">Amount: {formatCurrency(prize.amount)}</p>
                        <p className="text-xs text-slate-500">Proof upload: {prize.payout_status === 'paid' ? 'Verified' : 'Pending submission'}</p>
                      </div>
                      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.3em]">
                        <span className="rounded-full border border-white/20 px-3 py-1 text-white">{prize.payout_status}</span>
                        {prize.payout_status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => handleMarkPayout(prize)}
                            className="rounded-full border border-emerald-400/40 px-3 py-1 text-emerald-200 hover:bg-emerald-400/10"
                          >
                            Mark paid
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </article>
        )}

        {activeTab === 'analytics' && (
          <article className="rounded-4xl border border-white/10 bg-slate-900/70 p-6">
            <header className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-white">Pulse check</h2>
                <p className="text-sm text-slate-400">Northstar metrics for investors and charity partners.</p>
              </div>
            </header>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                <p className="text-xs uppercase tracking-[0.3em] text-emerald-200/70">Active subscribers</p>
                <p className="mt-3 text-4xl font-semibold text-white">{analytics.activeSubscribers}</p>
                <p className="text-sm text-slate-400">Members currently funding impact.</p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                <p className="text-xs uppercase tracking-[0.3em] text-emerald-200/70">Prize pool issued</p>
                <p className="mt-3 text-4xl font-semibold text-white">{formatCurrency(analytics.totalPrizePool)}</p>
                <p className="text-sm text-slate-400">Lifetime winnings across all draws.</p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                <p className="text-xs uppercase tracking-[0.3em] text-emerald-200/70">Charity contributions</p>
                <p className="mt-3 text-4xl font-semibold text-white">{formatCurrency(analytics.totalCharityContributions)}</p>
                <p className="text-sm text-slate-400">Based on current plan splits.</p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                <p className="text-xs uppercase tracking-[0.3em] text-emerald-200/70">Draw performance</p>
                <p className="mt-3 text-4xl font-semibold text-white">{analytics.drawCount} draws · {analytics.winnersCount} winners</p>
                <p className="text-sm text-slate-400">Cumulative since launch.</p>
              </div>
            </div>
          </article>
        )}
      </section>
    </main>
  )
}
