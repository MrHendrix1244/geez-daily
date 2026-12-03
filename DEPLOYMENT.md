# Deployment

## Where it runs
- App: GitHub Pages from `main` (root). Every push to `main` is live within a few minutes.
- Backend: Supabase project (database, auth, storage, Edge Functions `push` and `turn`).

## Releasing v2
1. Owner reviews the `v2` branch (screenshots, or run it locally: `python3 -m http.server` in the repository, then open http://localhost:8000).
2. Run `supabase/update-13-feed-practice.sql` in Supabase SQL Editor (safe to run twice; only adds tables and functions).
3. Merge `v2` into `main` on GitHub (pull request). Pages redeploys.
4. Users get the new version on their next open; the service worker version (`sw.js`, `VERSION`) must change in every release.

## Rollback
- App: on GitHub, revert the merge commit (or reset `main` to `checkpoint-before-v2`). Pages redeploys the old version.
- Database: update-13 only adds objects. To remove them: drop the four tables and five functions it creates. No existing data depends on them.

## Backups
Supabase free tier has no point-in-time recovery. Before large changes, export the database: Supabase → Database → Backups, or `pg_dump` with the connection string (kept private).

## Costs
Current: free tiers only. Would need approval: an AI tutor (API usage), larger storage for teacher video uploads, Supabase Pro for backups.
