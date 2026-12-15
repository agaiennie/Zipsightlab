# ZipSight Labs

Self-serve market intelligence for small businesses, built on free public data
(US Census ACS/CBP/ZBP, OpenStreetMap, FCC, Zippopotam, Open-Meteo, Grants.gov).
A sister product of GeoMarket Insights. Operated day to day by an AI agent.

- Root: the live free toolkit (guided `market-navigator` + 10 tools).
- `reports/`: paid report engine (not linked from the live site yet).
- `netlify/functions/census-proxy.js`: Census pass-through. The Census key lives
  only in the Netlify env var `CENSUS_API_KEY`, never in page source.
- `ops/healthcheck.sh`: daily health check.

Deploy: Netlify project `zipsightlab` auto-deploys `main` (linked 2026-12-15). Needs env var `CENSUS_API_KEY` (Functions scope).
