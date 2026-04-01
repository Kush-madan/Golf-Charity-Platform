import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Charities({ session }) {
  const userId = session?.user?.id

  const [charities, setCharities] = useState([])
  const [loading, setLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(true)
  const [selectedCharityId, setSelectedCharityId] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [savingId, setSavingId] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadCharities() {
      setLoading(true)
      setError('')

      const { data, error: queryError } = await supabase
        .from('charities')
        .select('id, name, description, image_url, featured')
        .order('featured', { ascending: false })
        .order('name', { ascending: true })

      if (queryError) {
        setError(queryError.message)
        setCharities([])
      } else {
        setCharities(data ?? [])
      }

      setLoading(false)
    }

    loadCharities()
  }, [])

  useEffect(() => {
    if (!userId) return

    async function loadProfile() {
      setProfileLoading(true)
      const { data, error: profileError } = await supabase.from('profiles').select('charity_id').eq('id', userId).single()

      if (profileError) {
        setSelectedCharityId(null)
        console.error('Unable to load profile charity preference', profileError.message)
      } else {
        setSelectedCharityId(data?.charity_id ?? null)
      }

      setProfileLoading(false)
    }

    loadProfile()
  }, [userId])

  const filteredCharities = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    if (!term) return charities
    return charities.filter((charity) => charity.name.toLowerCase().includes(term))
  }, [charities, searchTerm])

  const handleSelect = async (charityId) => {
    if (!userId || !charityId) return
    setSavingId(charityId)
    setError('')

    const { error: updateError } = await supabase.from('profiles').update({ charity_id: charityId }).eq('id', userId)

    if (updateError) {
      setError(updateError.message)
    } else {
      setSelectedCharityId(charityId)
    }

    setSavingId(null)
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12 text-slate-100 md:px-10">
      <div className="mx-auto max-w-6xl">
        <header className="text-center">
          <p className="text-xs uppercase tracking-[0.4em] text-emerald-200/70">Choose your impact</p>
          <h1 className="mt-3 text-4xl font-semibold text-white">Select the charity your rounds power</h1>
          <p className="mt-3 text-base text-slate-300">
            Featured partners appear first. Use the search below to find grassroots programs, hospital foundations, and adaptive golf
            initiatives to champion.
          </p>
        </header>

        <div className="mt-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <input
            type="search"
            placeholder="Search charities by name"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            className="w-full rounded-3xl border border-white/10 bg-slate-900/70 px-6 py-3 text-base text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20 md:max-w-md"
          />
          <p className="text-sm text-slate-400">
            {loading ? 'Loading charities...' : `${filteredCharities.length} charities`} ·{' '}
            {profileLoading ? 'Loading selection...' : selectedCharityId ? 'Charity selected' : 'No charity chosen yet'}
          </p>
        </div>

        {error && <p className="mt-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</p>}

        <section className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            <div className="col-span-full rounded-[2.5rem] border border-white/10 bg-slate-900/60 p-10 text-center text-slate-300">
              Fetching partner organizations...
            </div>
          ) : filteredCharities.length === 0 ? (
            <div className="col-span-full rounded-[2.5rem] border border-white/10 bg-slate-900/60 p-10 text-center text-slate-300">
              No charities found. Try a different search term.
            </div>
          ) : (
            filteredCharities.map((charity) => {
              const isSelected = selectedCharityId === charity.id
              const isSaving = savingId === charity.id

              return (
                <article
                  key={charity.id}
                  className="relative overflow-hidden rounded-[2.5rem] border border-white/10 bg-slate-900/60 p-6 shadow-[0_25px_70px_rgba(2,6,23,0.5)]"
                >
                  {charity.featured && (
                    <span className="absolute left-6 top-6 rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-emerald-200">
                      Featured
                    </span>
                  )}

                  <div className="mt-8 space-y-4">
                    <div className="h-40 w-full overflow-hidden rounded-3xl border border-white/5 bg-slate-800">
                      {charity.image_url ? (
                        <img src={charity.image_url} alt={charity.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-sm text-slate-400">Image coming soon</div>
                      )}
                    </div>
                    <div>
                      <h2 className="text-2xl font-semibold text-white">{charity.name}</h2>
                      <p className="mt-2 text-sm text-slate-300">{charity.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelect(charity.id)}
                      disabled={isSelected || isSaving}
                      className={`w-full rounded-2xl px-5 py-3 text-sm font-semibold transition ${
                        isSelected
                          ? 'border border-emerald-400/50 bg-emerald-400/10 text-emerald-200'
                          : 'bg-emerald-400 text-slate-950 hover:-translate-y-0.5 hover:bg-emerald-300'
                      } disabled:cursor-not-allowed disabled:opacity-70`}
                    >
                      {isSelected ? 'Selected ✓' : isSaving ? 'Saving...' : 'Select'}
                    </button>
                  </div>
                </article>
              )
            })
          )}
        </section>
      </div>
    </main>
  )
}
