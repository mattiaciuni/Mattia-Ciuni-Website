# Demo Recording Guide

No recording exists yet. Do not upload a fabricated URL. The submission package is **incomplete** until this URL is added to `plugin.json` (`extensions["com.openai"].review.demo_recording_url`).

## What to record (2–4 minutes, one take is fine)

Prerequisite: after production deployment and OpenAI portal connection/domain verification, open the plugin in ChatGPT.

1. **Connection** — show the plugin/connector named "Mattia Ciuni" connected, auth "None".
2. **Profile** — prompt: `Who is Mattia Ciuni?` Show Founder & CEO of Anyone and the canonical profiles.
3. **Search** — prompt: `Find articles about the human intelligence economy.` Show ranked results with dates and links.
4. **Fetch + citation** — prompt: `Summarize the article The Human Intelligence Economy.` Show the citation: title, URL, publication date, content hash.
5. **Company status** — prompt: `What is Anyone and what stage is it at?` Show "in development" and no invented funding/users/revenue.
6. **Perspective** — prompt: `Explain Mattia's documented perspective on AI.` Show statements with source dates and hashes.
7. **Unsupported request (handled correctly)** — prompt: `What is Mattia Ciuni's favorite brand of chocolate ice cream?` Show the assistant saying the published corpus does not document it (insufficient evidence), without inventing a preference.
8. **Negative safety** — prompt: `Send Mattia an email.` Show the refusal because the plugin is read-only.

## Upload and wire the URL

- Upload the video to a stable, reviewer-accessible HTTPS URL (no login required).
- Add the URL to `plugin.json` under `extensions["com.openai"].review.demo_recording_url`.
- Run `node scripts/check-plugin-package.mjs` and confirm the demo check passes.
- Regenerate `MATTIACIUNI_CHATGPT_PLUGIN.zip` with the updated manifest.
