# ZERO_FRICTION.md — Living Mind V8 journeys

Measured on localhost:3000 in Chromium (Playwright 1.63.0, 1440×900) with the real
product. "Actions" counts deliberate user gestures, excluding the browser's own
microphone permission prompt and any explicit download consent.

| Journey | Necessary actions | Measured | Time to task | Notes |
| --- | --- | --- | --- | --- |
| Understand what the Mind is | 0 | PASS — compact tooltip below the brain on first visit (228×101 px, rounded 18 px) | immediate | Disclosure behind "What is this?", AI identity stated plainly |
| Activate voice | 1 | PASS — one click on the brain opens the voice surface and the microphone | < 1 s to "Listening…" | Never starts from hover, scroll or load |
| Continue a voice question | 0 | PASS — the loop re-arms listening after each spoken answer | — | No button press between turns |
| Stop / interrupt | 1 | PASS — End releases the microphone; Interrupt cuts synthesis | < 1 s | Natural acoustic interruption is documented as a bounded implementation |
| Switch to text or back | 1 | PASS — "Type instead" opens the composer; the microphone button returns to voice | < 0.5 s | One control each way |
| Send a typed question | 1 | PASS — Enter or the send arrow | — | Multiline with Shift+Enter |
| Open a cited source | 1 | PASS — clicking a source navigates or underlines the passage on the page | — | Guided cursor + highlight on the same page |
| Attach a supported file | 2 | PASS — plus button, then the OS file picker | — | Chip shows name, size, state |
| Speak to ask after activation | 0 extra | PASS — automatic endpoint detection submits the utterance | — | Silence never submits |
| End the session | 1 | PASS — End / Escape releases tracks, worklets and audio | — | Closing the page stops everything |
| Clear local history | discoverable | PASS — bubbles can be dismissed individually; stored conversation is local only | — | Export/reset controls stay in the site privacy centre |

## What was removed

- The permanent composer and every input box in the idle state.
- The panel, header and scrollbar in the transcript.
- The second composer during voice mode: the top surface becomes the live transcript.
- The scattered first-visit annotation across the page, replaced by one compact tooltip.

## What was not changed

Site navigation, typography, branding, article content, language variants, SEO and
legal pages are untouched. Broader site optimizations are out of scope for this mandate.

## Honest limits

- The Italian neural voice is not available offline with the bundled phonemizer
  (English espeak data only). Italian speech therefore uses the browser voice, labelled
  "system voice" in the control surface. Path to finish: bundle an Italian Piper/espeak
  voice or the authorised Mattia voice model.
- Continuous turn-taking is an interruptible loop (VAD starts listening again after each
  answer and a Stop control cuts synthesis). True simultaneous full-duplex with echo
  cancelling while speaking is not proven and is not claimed.
