import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const planOptions = [
  {
    id: 'monthly',
    title: 'Monthly',
    priceLabel: '£9.99 / mo',
    price: 9.99,
    cadence: 'Billed every month',
    badge: null,
  },
  {
    id: 'yearly',
    title: 'Yearly',
    priceLabel: '£99.99 / yr',
    price: 99.99,
    cadence: 'Billed annually',
    badge: 'Save 17%',
  },
]

const features = [
  'Enter golf scores',
  'Monthly prize draw entry',
  'Support your chosen charity',
  'Winner verification system',
]

export default function Subscribe({ session }) {
  const userId = session?.user?.id
  const [currentPlan, setCurrentPlan] = useState('')
  const [status, setStatus] = useState('inactive')
  const [loading, setLoading] = useState(true)
  const [savingPlan, setSavingPlan] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!userId) return

    async function loadProfile() {
      setLoading(true)
      const { data, error: profileError } = await supabase
        .from('profiles')
        .select('subscription_plan, subscription_status')
        .eq('id', userId)
        .single()

      if (profileError) {
        console.error('Unable to fetch subscription data', profileError.message)
        setCurrentPlan('')
        setStatus('inactive')
      } else {
        setCurrentPlan(data?.subscription_plan ?? '')
        setStatus(data?.subscription_status ?? 'inactive')
      }

      setLoading(false)
    }

    loadProfile()
  }, [userId])

  const handleSubscribe = async (planId) => {
    if (!userId) return
    setSavingPlan(planId)
    setMessage('')
    setError('')

    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        subscription_plan: planId,
        subscription_status: 'active',
      })
      .eq('id', userId)

    if (updateError) {
      setError(updateError.message)
    } else {
      setMessage(`Subscription activated on the ${planId} plan. Stripe checkout hooks are ready for integration.`)
      setCurrentPlan(planId)
      setStatus('active')
    }

    setSavingPlan('')
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12 text-slate-100 md:px-10">
      <div className="mx-auto max-w-5xl text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-emerald-200/70">Subscription plans</p>
        <h1 className="mt-3 text-4xl font-semibold text-white">Unlock premium drops & measurable impact</h1>
        <p className="mt-3 text-base text-slate-300">
          Choose the cadence that fits your season. Secure Stripe checkout is ready—wire up your publishable key to take payment
          and we will sync the membership instantly.
        </p>
      </div>

      <div className="mx-auto mt-10 max-w-4xl rounded-4xl border border-white/10 bg-slate-900/70 p-6 text-sm text-slate-300">
        <p>
          Status: <span className="font-semibold text-white">{loading ? 'Loading...' : status === 'active' ? 'Active' : 'Inactive'}</span> ·
          Current plan: <span className="font-semibold text-white">{currentPlan || 'None selected'}</span>
        </p>
      </div>

      {error && <p className="mx-auto mt-6 max-w-4xl rounded-3xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</p>}
      {message && <p className="mx-auto mt-4 max-w-4xl rounded-3xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{message}</p>}

      <section className="mx-auto mt-10 grid max-w-5xl gap-6 md:grid-cols-2">
        {planOptions.map((plan) => {
          const isActive = currentPlan === plan.id && status === 'active'
          const isSaving = savingPlan === plan.id

          return (
            <article
              key={plan.id}
              className={`relative flex h-full flex-col rounded-[2.5rem] border border-white/10 bg-slate-900/70 p-8 text-left shadow-[0_40px_100px_rgba(2,6,23,0.6)] ${
                isActive ? 'border-emerald-400/50' : ''
              }`}
            >
              {plan.badge && (
                <span className="absolute right-8 top-8 rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-emerald-200">
                  {plan.badge}
                </span>
              )}

              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.4em] text-emerald-200/70">{plan.title} plan</p>
                <h2 className="text-4xl font-semibold text-white">{plan.priceLabel}</h2>
                <p className="text-sm text-slate-400">{plan.cadence}</p>
              </div>

              <ul className="mt-6 space-y-3 text-sm text-slate-200">
                {features.map((feature) => (
                  <li key={feature} className="flex items-center gap-3">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-emerald-400/40 text-xs text-emerald-200">✓</span>
                    {feature}
                  </li>
                ))}
                <li className="flex items-center gap-3 text-emerald-200/80">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-emerald-400/40 text-xs">✓</span>
                  Stripe integration ready (connect credentials to activate checkout)
                </li>
              </ul>

              <div className="mt-8 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => handleSubscribe(plan.id)}
                  disabled={isActive || isSaving}
                  className={`w-full rounded-2xl px-6 py-3 text-base font-semibold transition ${
                    isActive
                      ? 'border border-emerald-400/40 bg-emerald-400/10 text-emerald-200'
                      : 'bg-emerald-400 text-slate-950 hover:-translate-y-0.5 hover:bg-emerald-300'
                  } disabled:cursor-not-allowed disabled:opacity-70`}
                >
                  {isActive ? 'Current plan' : isSaving ? 'Processing...' : 'Subscribe'}
                </button>
                <p className="text-xs text-slate-400">
                  We hand off to Stripe for secure payment once your publishable key is configured. Until then, this button simulates the
                  membership update in Supabase.
                </p>
              </div>
            </article>
          )
        })}
      </section>
    </main>
  )
}
