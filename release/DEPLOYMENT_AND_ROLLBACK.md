# Deployment and Rollback

Production infrastructure remains Cloudflare Pages + Pages Functions. No new database, paid AI service or hosting provider was added.

## Current state

- Repository `main` contains the validated source commits.
- Local build: `npm run build` exit 0 (587 HTML files; knowledge snapshot and protocol manifests regenerated).
- Production observed before deployment: commit `2cc251f`, snapshot `k-fab19b523358` with stale identity in MCP responses.
- Deployment has not been performed from this session (credentials/access must be verified).

## Deploy

Preferred path (existing Cloudflare Pages Git integration):
1. Push `main` to `https://github.com/mattiaciuni/Mattia-Ciuni-Website`.
2. Cloudflare Pages builds the project (Next static export to `out/` plus `functions/`) and publishes atomically.
3. Verify after deploy:
   - `curl -s https://mattiaciuni.com/deploy.json` (commit and built_at)
   - `curl -s https://mattiaciuni.com/api/v1/health` (snapshot_version, counts)
   - `curl -s https://mattiaciuni.com/support/ -o /dev/null -w '%{http_code}'` -> 200
   - `curl -s https://mattiaciuni.com/privacy/` contains "The MCP server and public APIs"
   - `curl -s https://mattiaciuni.com/llms.txt` lists `/mcp` and does not say "no server-side MCP"
   - POST to `/mcp` calling `get_contact` returns `anyone@mattiaciuni.com`

Alternative manual deploy (if Wrestler/Wrangler is authenticated):
```
npm run build
npx wrangler pages deploy out --project-name <cloudflare-pages-project>
```
Check `npx wrangler whoami` first; if it reports no login, run `npx wrangler login` in a real terminal.

### Domain verification challenge (after portal gives token)

Do not create a fake token. When the OpenAI portal displays the challenge token for the MCP hostname:
1. Create `public/.well-known/openai-apps-challenge` containing **only** the exact token (plain text, no JSON, no newline preferred).
2. Rebuild and deploy (`npm run build` copies `public/` into `out/`).
3. Verify: `curl -s https://mattiaciuni.com/.well-known/openai-apps-challenge` returns exactly the token.
4. Complete the connection in the portal.

## Cache invalidation

- Static knowledge artifacts are new file content per build; Cloudflare Pages creates a new deployment. Purge Cloudflare cache for changed HTML/JSON paths if the dashboard has caching rules:
  - `/mcp/`, `/support/`, `/privacy/`, `/terms/`, `/.well-known/*`, `/llms.txt`, `/ai/*`, `/knowledge/*`, `/api/*`.
- MCP JSON responses are `Cache-Control: no-store`; the human `/mcp/` page is cached for 300s with `Vary: Accept, Origin`.
- After editorial publication, rebuild/deploy; the snapshot version changes and appears in every MCP response `meta.snapshot_version`.

## Rollback

1. In Cloudflare dashboard -> Pages project -> Deployments, select the previous healthy deployment and choose Rollback. This reverts static assets and Functions together.
2. Or revert the release commits on `main` (`git revert <sha>`) and push; Cloudflare Pages creates a new deployment.
3. Verify rollback with `/deploy.json`, `/api/v1/health`, and a `get_contact` call.
4. Do not force-push or rewrite history.
