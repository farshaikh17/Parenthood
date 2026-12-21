# Parenthood: pre-launch QA and audit (December 2026)

Audited commit: `dce1e72` (main). No application code was changed by this audit.

## Verdict

**No launch blockers.** The app is stable, private and durable:
- No crashes and no console errors in any flow.
- No save was lost in any scenario tested.
- No network calls of its own.
- Clean dependency audit for shipped code.
- Lighthouse performance 0.99.

It is not yet "way ahead of an MVP" in every area, though:
- **Game rules:** two core mechanics don't work as the UI describes, and button-mashing is rewarded.
- **Accessibility:** nothing in the game is announced to screen-reader users.
- **Content:** a few safety and accuracy items should be fixed before a public push.

**Recommendation:** fix the **Fix before launch** list below (about 1–2 focused days), then launch.

## How it was audited

Seven independent auditors each took a different angle. Every one worked on its own copy of the repo, and the main findings below were spot-checked against the code.

| # | Angle | Method | Result |
|---|---|---|---|
| 1 | Simulation rules | Repro tests + fuzz over 3 full ~45-day journeys | 0 blockers, 2 high, 5 medium |
| 2 | Save durability, backup, offline | Legacy-save migration, 60 fuzzed journeys, Chromium offline / two-tab tests | 0 blockers, 2 medium |
| 3 | Real-player browser playtest | 360 / 768 / 1440 px, every flow, 79 screenshots | 0 blockers, 4 medium |
| 4 | Accessibility (WCAG 2.2 AA) | axe-core on every screen + manual keyboard / zoom checks | 0 critical, 2 high |
| 5 | Security, privacy, supply chain, CI | Bundle scan, git-history secret scan, npm/bun audit | 0 blockers, 1 high (licence) |
| 6 | Content, medical accuracy, claims | Copy review against AAP / NHS / WHO / CDC guidance | 0 blockers, 3 high |
| 7 | React correctness, performance | Lighthouse, CPU-throttled profiling, 60-day save | 0 blockers, 3 medium |

Baseline at the start:
- typecheck passes;
- 108/108 unit tests pass;
- the build passes, including the 5 offline release checks;
- the last 5 CI runs are green.

---

## Resolution status (1.0.0)

All 12 code and content items in **Fix before launch** are fixed. For item 13, the Cloudflare part is done: the `parenthood-night-alerts` Worker, the `parenthood_alerts` KV namespace and the `parenthood` D1 database were deleted on 2026-12-21. They had no cron job and held no data, but the Worker was still publicly reachable and held a VAPID private key. Still for the owner: shut down any old AI Studio or Cloud Run deployment and revoke the Gemini API key in Google.

Many **Fix soon after launch** items are also done:
- save batching
- React type definitions
- the stricter simulation checks: unneeded care, away noise, the empty-parents crash
- `navigator.storage.persist()`
- `ignoreVary` in the service worker
- name and note length limits
- header wrapping
- page titles and focus
- labels, contrast and the pause button
- the night-alert cry
- the bottle label, timeline labels, nappy wording, the caregivers-screen wording, the "(M2)" text and the version number
- unused dependencies

Each one is listed in `CHANGELOG.md`.

Verified after the fixes:
- typecheck, which now also covers the React UI;
- 121 unit tests, including 13 new regression tests, 10 of which fail on the pre-fix code;
- the production build and its 5 offline checks;
- the 60-journey save-validator fuzz and the legacy-save migration (69/69);
- a Chromium pass at 360 and 1440 px, covering:
  - keyboard access to the dashboard cards, with focus and title on screen change;
  - live-region announcements;
  - the metric feed;
  - unneeded-care rewards;
  - offline reload;
  - zero console errors;
  - axe: no violations on the dashboard or settings.

Still open:
- Turn on TypeScript `strict`. It reports 14 errors, mostly null checks in tests.
- Rolling-over timing, skipped vaccination and growth-spurt windows, and how crying spells close.
- Migration path for future save formats, and recovery choices when a save is unreadable.
- Breastfeeding still uses a volume slider; the default bottle volume isn't age-based yet.
- The onboarding motivation options.
- The back button leaves the app.
- Major-version upgrades for Vite, Vitest and TypeScript; pinning Actions to commit SHAs; Dependabot.
- A custom domain to isolate localStorage.
- The CDC milestone links use pre-2024 paths and haven't been checked live.

## Fix before launch

### Gameplay correctness
1. **Soothing has no lasting effect.** `src/simulation/engine.ts:375`
   - **Problem:** comfort is recalculated from scratch every tick, so cuddle, rock, bath, burp and the caregiver bonus last about 1 second.
   - **Fix:** keep a decaying comfort modifier in state instead of resetting it each tick.
2. **Parent sleep debt is broken.** `engine.ts:449`
   - **Problem:** `toFixed(1)` rounding on every 1-second tick means sleep debt never builds in live play. It builds 20% too fast during catch-up, and nothing ever reduces it.
   - **Fix:** store it unrounded, round only for display, and add recovery while the parent sleeps or rests.
3. **Switching to Metric mid-game breaks feeding.** `src/components/ActionModal.tsx:52`
   - **Problem:** the slider's stored value of `3` (fl oz) is reused as 3 ml, so every feed underfeeds the baby until the page is reloaded.
   - **Fix:** store the amount in ml, or reset it when `unitSystem` changes.
4. **Pointless actions are rewarded.**
   - **Problem:** changing a clean nappy, overfeeding and repeat burps still lower stress and raise confidence, so mashing buttons beats reading the baby. Overfeeding also says "Still seems hungry" at 0% hunger.
   - **Fix:** scale rewards by actual need and fix the feedback text.
5. **Two-parent away mode drains the wrong parent.** `src/simulation/autopilot.ts`
   - **Problem:** the user's energy drops to 0 while the partner who is covering barely changes.

### Safety and accuracy content
6. **Solid food copy says "4–6 months".** `ActionModal.tsx:201-204`
   - **Problem:** WHO and AAP say about 6 months, and so does the app's own engine.
   - **Fix:** change the copy to "around 6 months".
7. **There is no "never shake a baby" message.**
   - **Problem:** the app simulates parent stress next to inconsolable crying, but never says it.
   - **Fix:** add the NHS-style "put baby down safely, step away, never shake" message to the self-care note, and show it the first time the baby becomes inconsolable.
8. **Night wakings show as 0 with the default settings.** `engine.ts:247-253`
   - **Problem:** the baby still wakes at night, but these events are only recorded when Night mode is on, which it isn't by default. Journals and reports then claim "0 night wakings", which breaks the "factual reports" promise.
   - **Fix:** always record night wakings and gate only the alert.

### Accessibility
9. **Nothing is announced to screen readers.**
   - **Problem:** action results, mood changes, "Action needed" and the six-month banner are silent. Causes: `App.tsx:704-715` and `DashboardScreen.tsx:181,270`.
   - **Fix:** add a polite `aria-live` status region for action results and an assertive one for urgent alerts.
10. **Seven dashboard controls are clickable `<div>`s a keyboard can't reach.**
    - **Where:** the baby avatar, need meters, wellbeing score and parent card at `DashboardScreen.tsx:244, 255, 288, 313, 338, 361, 492`, plus the `EducationalCard` header.
    - **Fix:** make them `<button>` elements.

### Repo and public hygiene
11. **No LICENSE file.**
    - **Problem:** 52 source files carry `SPDX-License-Identifier: Apache-2.0` headers, but the repo has no licence. Pick a licence and add `LICENSE`, or remove the headers.
12. **`metadata.json` declares `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`.**
    - **Problem:** this contradicts the "no AI service" promise. Delete the file, along with these AI Studio leftovers:
      - `assets/.aistudio/`
      - the garbled comment in `vite.config.ts`
      - the "Later versions may send real notifications" line in `DifficultyScreen.tsx:114`
      - "(M2)" in the Settings developer panel
13. **Old backend infrastructure may still be running (owner action).**
    - **Problem:** git history shows the old Cloudflare Worker (`parenthood-night-alerts`, KV, D1), the `/api/gemini` endpoints and an AI Studio deployment. If any of these are still live, they may hold old tester data and keep keys active.
    - **Fix:** delete them, revoke the Gemini key and rotate the VAPID keys. This needs the owner's accounts and can't be checked from here.

## Fix soon after launch

- **Performance: the whole save is written every second.**
  - It writes about 545 kB/s with a 60-day save, and causes 22 main-thread stalls over 50 ms in 30 s on a throttled CPU.
  - Fix: save immediately on actions and events, save tick state every 15–30 s and on `visibilitychange`, and validate only on load, import and export (`App.tsx:153-183`).
- **Type safety: `npm run lint` doesn't check any React code.** `@types/react` and `@types/react-dom` are missing and `strict` is off. With the types installed, strict mode finds only 14 minor errors, so this is cheap to fix.
- **Save robustness:**
  - Plan a save-format migration path before the first schema change (`backup.ts:13,35,145`).
  - When a save is unreadable, offer "download it / restore a backup / start over" instead of letting the player continue with progress that is never saved.
  - Call `navigator.storage.persist()`. Without it, iOS Safari can clear saves for sites not added to the Home Screen after about 7 days unused.
- **More simulation bugs:**
  - Rolling over unlocks at about day 119 instead of 135, then repeats daily.
  - Vaccination and growth-spurt windows can be skipped overnight or during long absences.
  - Crying spells only close when the baby sleeps, which skews the "response time" stats.
  - The responsiveness score counts events that resolve on their own; ignoring every crying spell still scored 80%.
  - Each tab switch adds a "0 minutes passed" event.
  - `calculateScore` throws if there are no parents.
- **UI and layout:**
  - Normal names such as "Maximilian" or "Anastasia-Rose" squeeze the dashboard header at 360–412 px.
  - Name and journal fields have no length limit.
  - Back button exits the app.
  - An empty journal entry can be saved.
- **More accessibility:**
  - Focus drops to the page body between onboarding steps.
  - The page title never changes.
  - Source links are 3.65:1 contrast at 10 px.
  - A Settings label doesn't match the checkbox's accessible name.
  - About 15 `animate-in` classes do nothing.
  - The pause button has no accessible name.
- **More content:**
  - Breastfeeding uses an ml slider.
  - The default bottle volume is high for week 1.
  - "Diaper" and "nappy" are mixed.
  - Raw action IDs show in the Timeline ("change diaper").
  - "Mental Health %" and the "secondary" parent label read as judgements of the player.
  - The onboarding motivation options assume a married couple.
  - The developer speed controls are visible to every player.
  - Versions disagree: Settings says 2.1, `package.json` says 0.0.0.
- **Offline:**
  - Use `cache.match(..., { ignoreVary: true })` in `scripts/sw.template.js:39`.
  - `/Parenthood` without the trailing slash doesn't open offline.
- **Dependencies:**
  - Remove the unused `motion`, `canvas-confetti`, `@types/canvas-confetti` and `autoprefixer`.
  - Move the build plugins to devDependencies.
  - Run `bun update`; one moderate advisory is in a build-only dependency.
  - Plan Vite 8, Vitest 5 and TypeScript upgrades.
  - Pin GitHub Actions to commit SHAs and add Dependabot.
- **Hosting:** `farshaikh17.github.io` is shared by every Pages site on the account, so any of them can read Parenthood's localStorage. A custom domain would isolate it.

## Verified as solid

- **Privacy:**
  - The built bundle makes no network calls.
  - A Content Security Policy is injected at build time.
  - There are no XSS sinks.
  - No live secrets anywhere in git history.
  - Notifications are never sent after the app closes.
- **Backups:** import validation is strong: size limits, strict UTF-8, prototype-pollution guards, an exact schema and cancel-safe restore.
- **Old saves:** saves made by the first public build (`f29fe66`) all migrate correctly (6 of 6).
- **Single-tab guard:**
  - a second tab waits, then opens the latest save;
  - a corrupted save is never overwritten;
  - storage refusal is reported to the player.
- **Offline:** reload works with GitHub Pages-style headers, and the app keeps working across an update.
- **Simulation stability:** 3 full fuzzed journeys produced no NaN, no out-of-range values and no crashes.
- **Clock and units:** time handling across daylight saving, midnight and the clock going backwards is correct, as are unit conversions.
- **Medical content:** safe sleep, crying curve, milestones, feed frequency and red-flag guidance match NHS, AAP, CDC and WHO.
- **Accessibility basics:**
  - dialogs trap and restore focus;
  - the app reflows at 320 px and at 400% zoom;
  - reduced motion is honoured;
  - body text has 7–11:1 contrast.
- **CI:** least-privilege permissions, and tests gate the deploy.
- **Load performance:** Lighthouse 0.99, LCP 1.7 s, bundle 117 kB gzipped, stable memory.

## Not verified

- The live site at `farshaikh17.github.io`, including its real response headers. This sandbox can't reach it.
- Real Safari and iOS devices, and screen readers on a physical device.
- A real six-week play-through. Late-game states were reached by seeding saves and using developer speed.
- The cited NHS and CDC links. The CDC "milestones" URLs use pre-2024 paths and may need updating.
