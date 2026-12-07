# Handover: Canon Vault game catalogue — 7-item request

Original request (verbatim intent): fix missing covers/platforms, compact the
inspector side card, reorder the catalogue by contrast + canon importance,
add a console-exclusive filter, refine the duration filter, add a new pixel
font, do a general polish pass, plus an open-ended "extend the list" pass
(bugs/perf/dead code/UX friction + obviously-missing features).

Run `node --test` from the repo root before and after any change — 14 tests
currently pass. Run `npm run build` after editing `data/games.json` to
regenerate `catalogue.json` (the site reads the built file, not the source).

## Done and verified

- **Platforms (item 1, data half):** all 305 games in `data/games.json` now
  have a `platforms` array (282 were authored this session from real release
  history, 23 pre-existed). `scripts/catalogue.mjs` validates the field.
- **Canon tier (item 3, data half):** added a `canon` field (1=landmark,
  2=major, 3=solid/niche) to all 305 games, authored from genuine critical/
  cultural consensus. Wired into `catalogue.mjs` validation and into
  `scripts/alternate-order.mjs` as a tiebreaker *after* contrast and
  franchise-chronology rules, so it never promotes a sequel ahead of its
  prequel.
- **Two real pre-existing bugs found and fixed** in
  `scripts/alternate-order.mjs`:
  1. `FRANCHISE_RULES` was missing `witcher` and several other series
     (Mass Effect, Max Payne, God of War, Metro, Half-Life, Portal, Metroid,
     Gran Turismo) — without a rule, the franchise-grouping fallback could
     split a series across non-adjacent keys and misorder it. Fixed by
     adding rules for all of these.
  2. `baldur-s-gate-enhanced-edition`'s Wikidata QID resolves to the 2012
     re-release date, not the 1998 original, which put Baldur's Gate 1 after
     Baldur's Gate 2 in curated order. Fixed with a new `releaseYearOverride`
     field (used only by `alternate-order.mjs`, does not change the year
     shown to users) — see `data/games.json` entry for that game.
  A verification script for this class of bug (checks every detected
  franchise's catalogue order against release year) was used ad hoc in this
  session but **was not saved as a file** — if you touch `alternate-order.mjs`
  or the games list again, rewrite this check (it's about 15 lines of Node,
  shown in this session's transcript) and rerun it before trusting the order.
- **Curated order regenerated:** ran
  `node scripts/alternate-order.mjs` after all data edits. Confirmed zero
  franchise-order violations across every series checked.
- **New pixel font (item 6):** installed `assets/fonts/pixelify-sans.ttf`
  (real OFL-licensed file, pulled from the `google/fonts` GitHub mirror,
  license text included at `assets/fonts/pixelify-sans-OFL.txt`). Wired as
  the new `--display` CSS variable (used for h1/h2, inspector label, score
  label — anywhere legibility at small sizes matters). The old
  `--display-heavy` (Press Start 2P) is kept only for `.brand` (the logotype),
  where its chunkiness is a deliberate stylistic choice, not a legibility
  problem.
- **Console-exclusive / platform filter (item 4):** added to
  `assets/model.js`:
  - `PLATFORM_FAMILIES` — groups raw platform IDs into PlayStation / Xbox /
    Nintendo / PC, plus a virtual `exclusive` family meaning "no PC release
    at all" (65/305 games qualify — verified against real platform data).
  - `platformMatches(game, filter)` — the matching logic, wired into
    `findGames()`.
  - `cleanFilters()` now validates and defaults a `platform` field.
  New `<select id="platform">` added to `index.html`'s filter bar (4th
  column; `.filter-primary` grid updated to 4 columns). `assets/vault.js`
  populates the options, listens for changes, and `syncFilters()` keeps the
  select's displayed value in sync with the active filter (this last part
  was the final fix applied this session — confirmed working, tests pass).
- **Compact inspector / "side card" (item 2):** `assets/styles.css` and
  `index.html` changed so the cover and title/byline/platform-chips sit
  side-by-side (a 2-column CSS grid) instead of stacked full-width above
  everything else. Also:
  - The description (`#detail-note`) now clamps to 3 lines with a
    "Read more" / "Show less" toggle button (`#detail-note-toggle`), shown
    only when the text actually overflows (measured via `scrollHeight` vs
    `clientHeight` after layout settles).
  - The "Sources & edition" block (`#detail-sources`) is now collapsed by
    default behind a toggle button, since it's the least-used, most
    space-hungry section.
  - `assets/vault.js`'s `renderInspector()` resets both toggles to their
    collapsed/clamped state on every game selection, and two new click
    listeners handle the toggling.

## Not started — do these next, in this order

1. **Visually verify the inspector compaction actually works and fits one
   screen without scrolling**, per the original ask. This was never
   rendered/screenshotted this session. Use the `artifact-emulator` skill
   (`/mnt/skills/examples/artifact-emulator/SKILL.md`) or open
   `index.html` directly and resize to common viewport heights (e.g. 800px,
   900px) with a game selected. Check:
   - Does the whole inspector panel fit without the page/panel needing to
     scroll, at a typical laptop height?
   - Does the "Read more" toggle actually appear/disappear correctly (it
     depends on `requestAnimationFrame` timing — this is the single
     riskiest piece of new code in this session and the most likely to need
     a tweak).
   - Does the sources-collapse toggle look right (chevron rotation, spacing)?
   - Check narrow/mobile layout (`inspector-dialog`) still works; it reuses
     `.inspector` styles and wasn't specifically re-reviewed after the CSS
     changes.
2. **Item 5 — refine the duration filter.** Not started. Currently
   `model.js` has four buckets: short (≤15h), medium (15–45h), long (>45h),
   unknown. "More refined" likely means finer-grained buckets (e.g. split
   "short" into <5h / 5–15h, split "long" into 45–80h / 80h+, or switch to a
   dual-handle range slider) — decide with the user if ambiguous, but a
   reasonable default: expand to 6 buckets (≤5h, 5–15h, 15–30h, 30–60h,
   60h+, unknown) and update the `<select id="time">` options in
   `index.html`, `TIMES` array and `timeMatches()` in `model.js`, and the
   corresponding `<option>` labels.
3. **Item 7 — general polish pass.** Not started beyond the font and
   inspector changes above. Re-read `/mnt/skills/public/frontend-design/
   SKILL.md` (already read once this session) and do a deliberate pass:
   check spacing consistency, hover/focus states, the game-grid card density
   given the new platform-chip line (card height may have grown since every
   card now always shows real platform data instead of "Platforms pending"
   placeholders for 282 more games — verify this didn't break the grid's
   fixed card proportions).
4. **"Extend the list" engineering pass.** Not started as a deliberate pass,
   though a few items surfaced incidentally and were fixed (the two
   franchise-order bugs above). Do a dedicated pass for: bugs, performance,
   dead code, UX friction, and obviously-missing features implied by the
   product's purpose (e.g.: is there a way to filter to "has a cover art"
   only; does the new platform filter interact sensibly with the existing
   genre/time/status filters when combined; is `PLATFORM_FAMILIES`'
   `psp`/`vita`/`ds`/`3ds` grouping into their parent family confusing to
   users expecting a literal console filter — consider whether handheld
   vs. home console should be split).

## Known limitations / things you should NOT silently "fix"

- **Cover art:** 26 games still have no cover file
  (`assets/covers/<id>.webp` missing). These were intentionally left as
  styled placeholder cards (`.cover-fallback`, already existing in the
  codebase) rather than fabricated or downloaded copyrighted box art. If the
  user wants real covers, they need to supply the image files or explicitly
  authorize web-sourcing per-title.
- **Canon tiers are a one-time editorial judgment**, not derived from an
  API or dataset — they were explicitly requested as "invent one" by the
  user. If asked to defend a specific game's tier, say so plainly; don't
  claim it's sourced from an external ranking.
- **Platform data accuracy:** authored from verified release-platform
  history (background knowledge), not an API. If the user reports a
  specific game's platform list is wrong, fix that one entry directly in
  `data/games.json` and rerun `npm run build` — don't regenerate the whole
  table.

## File manifest changed this session

- `data/games.json` — platforms, canon, releaseYearOverride added; file
  reordered by `alternate-order.mjs`.
- `catalogue.json` — rebuilt via `npm run build` (must be rebuilt again
  after any further `data/games.json` edit).
- `scripts/catalogue.mjs` — validates `canon` field, passes it through.
- `scripts/alternate-order.mjs` — franchise rules extended, canon tiebreak
  added, `releaseYearOverride` support added.
- `assets/model.js` — `PLATFORM_FAMILIES`, `platformMatches()`, `platform`
  filter field.
- `assets/vault.js` — platform select wiring, inspector toggle handlers,
  `syncFilters()` platform sync.
- `assets/styles.css` — new font-face + `--display`/`--display-heavy`,
  compacted inspector CSS, new filter grid column, toggle button styles.
- `index.html` — new platform `<select>`, description/sources toggle
  buttons.
- `assets/fonts/pixelify-sans.ttf` + `pixelify-sans-OFL.txt` — new font,
  OFL-licensed.
