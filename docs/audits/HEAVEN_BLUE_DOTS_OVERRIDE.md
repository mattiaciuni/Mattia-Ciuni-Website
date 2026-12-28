# Heaven Blue Dots Only — Brand Override Audit

Date: 2026-12-28 · Branch: `optimization/zero-ai-slop` (Freepi isolation kept; no deploy).

## Rule applied
All brand artwork is built only from structured square microdots in the Heaven Blue spectrum: Ice `#E6F5FF`, Heaven `#8FCDF4`, Sky `#69B8ED`, Azure `#398ED5`, Deep `#0877D8`, with continuous interpolation. Light mode: white/near-white background with Heaven Blue artwork. Dark mode: near-black background with luminous Heaven Blue artwork. Typography, functional icons, accessible controls and semantic status colours stay conventional. No pure white or black particles, no circles/diamonds/pluses, no grid lines, no solid artistic shapes, no unrelated accents.

## Changes in this round
| Surface | Before | After |
|---|---|---|
| `lib/generative-dots.ts` | `DOT_PALETTE` exposed White `#FFFFFF` and Ink `#111111`; interpolation used 4 stops (Heaven→Deep) | Palette exposes only the five Heaven Blue colours; `RGB_STOPS` interpolate continuously across all five (Ice→Deep in light mode, Deep→Ice in dark mode) |
| `public/generative-dots-worker.js` | Ambient worker forced shape `1` (circles) and draw code had circles/diamonds/pluses; 4-stop palette | Square microdots only (`fillRect`), 5-stop Heaven Blue interpolation |
| `components/GenerativeDots.tsx` | Main-thread fallback had shape variety incl. circles/diamonds/pluses; comment said "pallini" | Square microdots only, no non-square draw branches; 5-stop palette via shared `dotColorCss` |
| `components/TopicDotArt.tsx` | Random discrete pick from 5 hex colours | Continuous Heaven Blue interpolation computed from deterministic field heat + opacity; square microdots only |
| `components/MindBubbles.tsx` | CSS `radial-gradient` circle texture; background `rgba(232,246,255)` | Inline SVG square microdot tile in Deep at low opacity; Ice background `#E6F5FF` (230,245,255); Sky border |
| `components/DiscoveryAnnotation.tsx` | 2px `rounded-full` connector dots | 2px square microdots in Sky |
| `components/DottedLogo.tsx`, `lib/webgpu-logo.ts` | 4-stop assumed heat range, logo only Heaven↔Sky; WebGPU used ad-hoc Deep↔Heaven formula | Both use shared 5-stop Heaven Blue interpolation with theme-specific heat ranges; square microdots only |
| `scripts/generate-visuals.mts` | 4-stop light palette; logo Heaven→Sky linear | 5-stop Ice→Deep palette; logo uses the shared interpolation, remains square microdots |
| `scripts/gen-avatar.mjs` + `public/mattia.webp` | Grayscale conventional photo avatar | Dot portrait generated from `design/mattia.png` as a 40×40 grid of square microdots in Heaven Blue on transparent background (works on white and near-black), under the ~4 KB avatar budget |
| `scripts/gen-logo.mjs` + `public/logo.svg` | Grey `#686868` fill (solid logo) | Azure `#398ED5` silhouette mask for the dotted logo / admin mask; colouring has no effect on alpha masks |
| `components/BrainEntity.tsx` (protected Living Mind) | Already square `fillRect` microdots with `HEAVEN_BLUE` 5 colours, directional lighting and 3D perspective | Verified compliant; not modified |

## Already compliant (verified, unchanged)
- `generate-visuals.mts` article covers/illustrations/OG cards: square microdots only, dot density/size/alpha/negative space create light and depth; `og.png` text stays conventional typography.
- `DottedLogo` and WebGPU logo: square microdots from the logo mask; theme-aware light/dark.
- Ambient dots: pointer-driven repulsion/spring (subtle perspective interaction), reduced-motion static frame, pause control, hidden-tab pause, Worker/OffscreenCanvas fallback; no grid lines, no glow, no solid gradients.
- Functional UI: social icons on `/link/`, admin icons, typography, accessible controls keep their functional colours (allowed exception in the override).
- No photographic surfaces remain in code; `design/` masters are source files, and the served avatar is now a dot portrait.

## Legacy / notes
- `scripts/og.ps1` is the older PowerShell OG generator using `design/og-sfondo.png` backgrounds + text; the active visual engine is `scripts/generate-visuals.mts` (dot engine). If `og.ps1` is used again, run `generate-visuals` or port it to the dot engine first.
- Protected Living Mind files (`BrainEntity`, `GenerativeDots`) were edited only where required by this explicit brand override (`GenerativeDots` shape variety); keep Freepi's V8/V8.1 changes when merging and reapply this microdot-only constraint.
- Existing generated PNGs in `public/` were already produced from the approved Heaven Blue square-dot engine; regeneration with `npx tsx scripts/generate-visuals.mts` is optional to pick up the added Ice stop in future cards.

## Validation
Per user instruction, no test/check run was executed after edits; run before commit integration/deploy: `node scripts/gen-avatar.mjs` (already run for `mattia.webp`), `npx tsc --noEmit`, `npx next build --webpack`, `node scripts/check-dots-engineering.mjs http://localhost:3001`, visual check of home light/dark and `/thoughts/money-layer-for-ai-agents/`, and card/OG previews with `npx tsx scripts/generate-visuals.mts --preview 8`.
