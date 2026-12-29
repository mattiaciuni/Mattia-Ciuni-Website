# Production Staleness Investigation

Date: 2026-12-29. Target: `https://mattiaciuni.com`.

## Findings

| Check | Observed |
| --- | --- |
| Deployed commit (`/deploy.json`) | `2cc251f6f2c9f559f604f23bb962db468f96830a` (baseline, before the fixes) |
| Repository `origin/main` | `b712de4` and later fix commits (contains all identity/protocol/tool fixes) |
| Live MCP `get_contact` | still `m@knowcomputer.com`, snapshot `k-fab19b523358` |
| Live `/api/v1/health` | snapshot `k-fab19b523358`, generated 2026-12-29T20:00:04Z |
| `/knowledge/edge.json` headers | `cf-cache-status: DYNAMIC`, `Cache-Control: public, max-age=300, s-maxage=300`, ETag present |
| `/mcp` headers (HTML) | `cf-cache-status: DYNAMIC`, `Cache-Control: public, max-age=300, s-maxage=300` |
| MCP JSON-RPC responses | `Cache-Control: no-store` (never edge-cached) |
| Local build snapshot | `k-a838f8b41ed5` with canonical email `anyone@mattiaciuni.com` |
| Wrangler auth | `npx wrangler whoami` -> not authenticated |
| Cloudflare/GitHub deploy tokens | none present in the environment |
| Cloudflare Pages Git auto-deploy | did not produce a new deployment after the push |

## Root cause

1. **Primary:** production is still running the baseline commit `2cc251f`. The GitHub push succeeded, but no new Cloudflare Pages deployment was created from this environment (no authenticated wrangler, no deploy token, no deploy workflow in `.github/workflows`). Therefore edge Functions and `out/` assets are the old build. This is the reason identity is stale.
2. **Secondary (fixed in source):** knowledge snapshots were fetched from a fixed URL (`/knowledge/edge.json`) with `s-maxage=300`. A new deployment could still be served stale edge-cached JSON for up to 5 minutes if the same URL/path was cached. MCP responses themselves were already `no-store`.
3. Snapshot generation itself is correct: the local build regenerates `out/knowledge/*` and `public/knowledge/*` from the same public export, and the parity gate verifies canonical identity and protocol declarations.

## Fixes applied (automatic cache invalidation on future publications)

- `functions/lib/knowledge.ts`: cold isolates read `/deploy.json` (no-store) and append its commit/build token as `?v=<version>` to `/knowledge/edge.json` and `/knowledge/graph.json`. Every deployment therefore fetches a distinct asset cache key; old snapshot caching cannot survive a deploy.
- `public/_headers`: `/knowledge/*` now uses `Cache-Control: public, max-age=0, must-revalidate`; Cloudflare caching for the rest of the site is unchanged.
- Targeted purge helper: `npm run cache:purge` (`scripts/purge-cloudflare-cache.mjs`) purges only 12 knowledge/MCP URLs using `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ZONE_ID`; it never purges the whole zone.

## Required to update production (external blocker)

Because no Cloudflare credentials are available here:

1. `npx wrangler login`
2. `npm run build`
3. `npx wrangler pages deploy out --project-name <cloudflare-pages-project>`
   or enable/confirm Cloudflare Pages Git integration on `main`.
4. Optionally purge targeted URLs with `npm run cache:purge`.
5. Verify:
   - `/deploy.json` commit is the new `main` SHA
   - `/api/v1/health` snapshot_version matches the new build
   - `get_contact` returns `anyone@mattiaciuni.com` and canonical social URLs
   - `/support/` returns 200
   - `/.well-known/openapi.json` and `/llms.txt` advertise `/mcp`
   - repeat `get_contact`, `get_profile`, `get_company`, `search`, `fetch`, `get_perspective`, `explore`, `get_timeline`, `get_research`, `get_updates`, `get_context`, `verify_claim` against production and confirm snapshot versions match.

Do not disable Cloudflare caching globally; the versioned asset URL and no-store MCP responses isolate freshness to the knowledge layer.
