# Albany Brief

Albany Brief is a New York State civic tracker that turns Albany legislation into something residents can actually use.

Users enter a New York address and the app:

- resolves their State Senate and State Assembly districts
- finds their current legislators
- pulls recent bills from the New York Open Legislation API
- generates plain-language summaries with Gemini
- caches everything in Supabase so the app stays fast and cheap
- builds a ready-to-send message to a legislator

## Stack

- Next.js App Router
- TypeScript
- Supabase Postgres
- Google Civic Information API
- New York Open Legislation API
- Gemini Developer API

## Project structure

- App shell: [src/app/page.tsx](/Users/haydenchertock/Documents/New%20project/src/app/page.tsx)
- Global styles: [src/app/globals.css](/Users/haydenchertock/Documents/New%20project/src/app/globals.css)
- Address lookup API: [src/app/api/resolve-address/route.ts](/Users/haydenchertock/Documents/New%20project/src/app/api/resolve-address/route.ts)
- Bill feed API: [src/app/api/legislator-feed/route.ts](/Users/haydenchertock/Documents/New%20project/src/app/api/legislator-feed/route.ts)
- Contact generator API: [src/app/api/contact-rep/route.ts](/Users/haydenchertock/Documents/New%20project/src/app/api/contact-rep/route.ts)
- Manual refresh API: [src/app/api/refresh-data/route.ts](/Users/haydenchertock/Documents/New%20project/src/app/api/refresh-data/route.ts)
- Open Legislation client: [src/lib/open-legislation.ts](/Users/haydenchertock/Documents/New%20project/src/lib/open-legislation.ts)
- Google Civic client: [src/lib/google-civic.ts](/Users/haydenchertock/Documents/New%20project/src/lib/google-civic.ts)
- Gemini summarizer: [src/lib/gemini.ts](/Users/haydenchertock/Documents/New%20project/src/lib/gemini.ts)
- Supabase repository layer: [src/lib/repository.ts](/Users/haydenchertock/Documents/New%20project/src/lib/repository.ts)
- Database setup: [supabase/setup.sql](/Users/haydenchertock/Documents/New%20project/supabase/setup.sql)

## 1. Create the APIs you need

### Google Civic Information API

1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Create a project.
3. Enable `Civic Information API`.
4. Create an API key.
5. Copy it for `GOOGLE_CIVIC_API_KEY`.

This app uses Google Civic only for address lookup and representative resolution.

### New York Open Legislation API

1. Go to [legislation.nysenate.gov](https://legislation.nysenate.gov/).
2. Register for a free API key.
3. Copy it for `NYSENATE_API_KEY`.

This app uses:

- `GET /api/3/members/{sessionYear}?full=true`
- `GET /api/3/bills/{sessionYear}/search?term=...`
- `GET /api/3/bills/{sessionYear}/{printNo}?view=no_fulltext`

The app automatically uses the odd-numbered session year. For example, in 2026 it still queries the `2025` session.

### Gemini API

1. Go to [Google AI Studio](https://aistudio.google.com/).
2. Create an API key.
3. Copy it for `GEMINI_API_KEY`.

The app sends bill title, sponsor memo, chamber, and status to Gemini and stores the summary in Supabase so the same bill does not get summarized repeatedly.

## 2. Create Supabase

1. Go to [supabase.com](https://supabase.com/).
2. Create a new project.
3. Open `SQL Editor`.
4. Paste the contents of [supabase/setup.sql](/Users/haydenchertock/Documents/New%20project/supabase/setup.sql).
5. Run it.

This creates:

- `district_lookups`
- `legislators`
- `bill_cache`

The app uses the `service_role` key only on the server. Do not expose it in the browser.

## 3. Add environment variables

Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

Required variables:

- `GOOGLE_CIVIC_API_KEY`
- `NYSENATE_API_KEY`
- `GEMINI_API_KEY`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Optional:

- `REFRESH_SECRET`

## 4. Install and run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Test with a real New York address like:

```text
350 5th Ave, New York, NY 10118
```

## 5. How the implementation works

### Address flow

`/api/resolve-address`:

1. hashes the address for cache lookup
2. checks Supabase `district_lookups`
3. if missing, calls Google Civic
4. extracts `sldu` and `sldl` district codes
5. loads legislators for the current session from Supabase
6. if legislators are missing, syncs them from Open Legislation
7. returns districts plus the matched senator and assemblymember

### Bill flow

`/api/legislator-feed`:

1. takes the session year and member ids
2. searches the Open Legislation bills index for each sponsor
3. normalizes bill data
4. checks Supabase `bill_cache`
5. if summary is missing, calls Gemini and stores the result
6. returns a UI-ready list of bills

### Contact flow

`/api/contact-rep`:

1. receives a legislator and bill title
2. creates a short, polite civic message
3. returns `subject`, `body`, and a `mailto:` link

## 6. Launch on GitHub

From this folder:

```bash
git init
git add .
git commit -m "Initial commit: Albany Brief"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

If the remote already exists, skip the `git remote add origin` line.

## 7. Deploy on Vercel

1. Push the repo to GitHub.
2. Go to [vercel.com](https://vercel.com/).
3. Import the GitHub repo.
4. Add every variable from `.env.local` into Vercel project settings.
5. Deploy.

Because this app does server-side API calls, every secret must be added in Vercel too.

## 8. Common setup mistakes

- Using `2026` instead of `2025` for the active legislative session.
- Putting `SUPABASE_SERVICE_ROLE_KEY` in client-side code.
- Forgetting to enable the Google Civic API.
- Expecting a summary when Gemini free-tier quota is exhausted.
- Not running the SQL schema before starting the app.

## 9. Safe next upgrades

- Add user auth and saved bills.
- Add weekly district digests.
- Add vote-history timelines for each legislator.
- Add NYC Council as a separate v2 source.
