# Forex Intelligence

Read-only MT4/MT5 trading analytics workspace built with Next.js, Supabase and MetaApi.

## Included
- Email/password authentication
- User-isolated Postgres storage with Row Level Security
- MT4/MT5 account onboarding through MetaApi secure configuration links
- Two-year closed-deal history import with idempotent upserts
- Trade journal, equity curve, win rate, expectancy, profit factor and drawdown
- Position-size calculator and CSV export
- No trade execution; this application does not store broker passwords

## Required services
1. Supabase for authentication and persistent Postgres storage.
2. MetaApi for MT4/MT5 read-only connectivity. MetaApi is a paid third-party service; check its pricing before connecting customer accounts.
3. Vercel for hosting.

## Setup
1. Create a Supabase project.
2. Run the SQL in supabase/schema.sql in the Supabase SQL Editor.
3. Enable email/password in Supabase Auth. Add the production URL and /auth/callback to allowed redirect URLs.
4. Create a MetaApi account and generate an API token with account-management and client API access.
5. In Vercel project forex-intelligence, add these environment variables for Production, Preview and Development:
   - NEXT_PUBLIC_SUPABASE_URL
   - NEXT_PUBLIC_SUPABASE_ANON_KEY (or Supabase publishable key)
   - METAAPI_API_TOKEN (server-only secret)
6. Redeploy after setting environment variables.
7. Create an app user, add an MT4/MT5 account using the exact broker server name, complete MetaApi's secure configuration page with investor/read-only credentials, then sync history.

## Security
- Never expose METAAPI_API_TOKEN in a NEXT_PUBLIC_ variable.
- Do not paste broker passwords into this app. MetaApi's configuration link collects credentials directly.
- RLS isolates each user's account and trade rows.
- This is analytics software, not investment advice. Results depend on broker history completeness, commissions, swaps and account currency.

## Current boundaries
- Historical synchronisation is user-triggered; scheduled/background refresh needs a durable scheduler.
- The first connector imports closed deals only. Live tick streaming, multi-currency conversion, billing, admin moderation and compliance workflows are not implemented.
- MetaApi is a third-party dependency and may impose per-account charges and rate limits.
