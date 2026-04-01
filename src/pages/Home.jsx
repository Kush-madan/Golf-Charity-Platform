import { Link } from 'react-router-dom'

const highlights = [
  {
    title: 'Purpose-Driven Play',
    copy: 'Every subscription fuels junior golf programs and hospital partners so every round changes more than a scorecard.',
  },
  {
    title: 'Premium Tee Gifts',
    copy: 'Members unlock quarterly drops curated with tour pros—from custom wedges to once-in-a-season golf retreats.',
  },
  {
    title: 'Impact Leaderboard',
    copy: 'Track how many meals, scholarships, and clinics you fund. Charity impact is treated like the most important stat.',
  },
]

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="relative isolate overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-black">
        <div className="absolute inset-0 -z-10 opacity-60" aria-hidden="true">
          <div className="absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-emerald-400/30 blur-[120px]"></div>
          <div className="absolute bottom-0 left-0 right-0 h-80 bg-gradient-to-t from-slate-950"></div>
        </div>

        <div className="mx-auto flex max-w-6xl flex-col gap-16 px-6 pb-20 pt-24 text-center md:gap-20 md:px-12">
          <div className="space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.5em] text-emerald-200/60">Digital Heroes</p>
            <h1 className="text-4xl font-semibold tracking-tight text-slate-50 sm:text-5xl md:text-6xl">
              Subscribe, Play Golf, Win Prizes, Support Charity
            </h1>
            <p className="mx-auto max-w-3xl text-lg text-slate-300">
              The only golf subscription where premium experiences and purpose collide. Each month unlocks curated events,
              luxe gear drops, and measurable impact for the causes you care about.
            </p>
          </div>

          <div className="mx-auto flex flex-col gap-4 sm:flex-row sm:justify-center">
            <Link
              to="/signup"
              className="rounded-full bg-emerald-400 px-8 py-3 text-base font-semibold text-slate-900 shadow-emerald-400/50 transition hover:-translate-y-0.5 hover:bg-emerald-300"
            >
              Join The Movement
            </Link>
            <Link
              to="/login"
              className="rounded-full border border-white/20 px-8 py-3 text-base font-semibold text-slate-100 transition hover:-translate-y-0.5 hover:border-white/40"
            >
              Member Login
            </Link>
          </div>
        </div>
      </div>

      <section className="mx-auto -mt-16 max-w-6xl px-6 pb-24 md:px-12">
        <div className="grid gap-6 md:grid-cols-3">
          {highlights.map((item) => (
            <article
              key={item.title}
              className="rounded-3xl border border-white/10 bg-white/5 p-8 text-left shadow-[0_10px_45px_rgba(15,23,42,0.45)] backdrop-blur"
            >
              <p className="text-sm uppercase tracking-[0.35em] text-emerald-300/70">{item.title}</p>
              <p className="mt-4 text-lg text-slate-200">{item.copy}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}
