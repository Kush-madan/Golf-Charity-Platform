# Digital Heroes - Golf Charity Subscription Platform

> A React + Vite experience where golfers subscribe, earn rewards, and generate measurable impact for partner charities. Tailwind CSS powers the dark premium interface and Supabase manages authentication as well as the backing data platform.

## Tech Stack

- React 19 with Vite for the SPA framework and build tooling
- Tailwind CSS for utility-first, themeable styling
- Supabase (`@supabase/supabase-js`) for email/password auth and database access
- React Router for multi-page flows (home, auth, dashboard)

## Getting Started

1. **Clone & install**

	 ```bash
	 npm install
	 ```

2. **Configure environment variables**

	 Create a `.env` file (or copy `.env.example`) and provide credentials from your Supabase project:

	 ```bash
	 VITE_SUPABASE_URL=your-project-url
	 VITE_SUPABASE_ANON_KEY=your-anon-key
	 ```

3. **Run locally**

	 ```bash
	 npm run dev
	 ```

4. **Build for production**

	 ```bash
	 npm run build
	 npm run preview # optional local preview of the production bundle
	 ```

## Key Features

- Emotion-forward landing page that highlights charitable impact before golf aesthetics
- Modern, dark-themed authentication flows with client-side validation and Supabase-backed actions
- Protected dashboard route with Supabase-powered score logging, rolling 5-score cap, subscription insights, and contribution controls
- Dedicated Charities page to search featured partners and update your profile’s `charity_id`
- Subscription selection page that simulates Stripe checkout while activating monthly/yearly plans in Supabase
- Draw engine utilities to simulate winning numbers and a Draw center page showing results, payouts, and countdowns
- Tailwind configuration tuned for the luxury brand feel (custom radii, gradients, and typography)
- Admin cockpit (`/admin`) with member controls, draw orchestration, charity CRUD, payout verification, and analytics cards

## Project Structure

```
src/
  components/
    Navbar.jsx
    ProtectedRoute.jsx
  lib/
    supabase.js
    profile.js
    drawEngine.js
  pages/
    Home.jsx
    Login.jsx
    Signup.jsx
    Dashboard.jsx
    Charities.jsx
    Subscribe.jsx
    Draw.jsx
    Admin.jsx
  App.jsx
  main.jsx
  index.css
```

## Admin SQL

Run the following SQL in Supabase to add the admin flag and grant administrators unrestricted access to managed tables:

```sql
alter table public.profiles
  add column if not exists is_admin boolean default false;

alter table public.profiles enable row level security;

create policy "admin full access"
  on public.profiles
  for all
  using (
    auth.jwt() ->> 'email' = 'admin@example.com'
    or exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_admin)
  )
  with check (
    auth.jwt() ->> 'email' = 'admin@example.com'
    or exists(select 1 from public.profiles p where p.id = auth.uid() and p.is_admin)
  );
```

Update the email in the policy (and `ADMIN_EMAIL` in `src/lib/admin.js`) to match the address you want to treat as the hard-coded super admin.

## Deployment Notes

- The app expects valid Supabase credentials at build time. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your deployment provider (Vercel, Netlify, etc.).
- Use fresh accounts for hosting and Supabase per the challenge guidelines.
- After deployment, verify that `/login`, `/signup`, and `/dashboard` are reachable and that Supabase redirect URLs include your production domain.
- `vercel.json` ensures SPA rewrites on Vercel so React Router handles every route, including `/admin`.

## Deploying to Vercel

1. Install the Vercel CLI globally if you have not yet: `npm i -g vercel`.
2. Run `npm run build` to produce the production bundle.
3. Execute `vercel` (or `vercel --prod`) from the project root and follow the prompts. Provide the Supabase env vars when Vercel asks for environment secrets.
4. The included `vercel.json` automatically rewrites every request to `index.html`, so no extra routing config is necessary. After the first deploy, subsequent `vercel --prod` runs will ship updates.

## Available Scripts

| Command        | Description                                      |
| -------------- | ------------------------------------------------ |
| `npm run dev`  | Start the Vite dev server with HMR               |
| `npm run build`| Create a production build                        |
| `npm run preview` | Preview the production build locally         |
| `npm run lint` | Run ESLint across the project                    |

## License

This project is provided as part of the Digital Heroes coding challenge. Use it as a starting point for your submission and adapt as needed for the final demo/deployment.
