# ABC Fun: Improvement Plan (performance, animations, sound, architecture)

Audit date: 2026-12-06. Branch: `claude-dev`. Approved by the project owner.

This plan is written for an AI coding agent (Claude Sonnet) to execute **one batch at a time**.
Each batch is run in its own session, then reviewed before the next one starts.

---

## 0. Rules for every batch (read first)

1. **Read before coding:** `CLAUDE.md`, `ARCHITECTURE.md`, `AGENTS.md`, then the files listed in your batch.
2. **Scope:** do only the items in your batch. **No new features**, no redesigns, no copy changes,
   no color changes, unless an item says so. If you find another problem, list it in your report; don't fix it.
3. **Keep behavior identical** except where an item explicitly changes it. Difficulty values, word counts,
   round lengths and texts stay the same.
4. **Conventions to keep:**
   - Screen ids live in `src/data/screens.ts`; the bottom bar keeps exactly 5 tabs.
   - Every spoken, tappable element keeps `{...speechProps(sourceId)}` with the same source ids.
   - Screens read content only through `vocabularyManager` helpers.
   - Colors come from CSS variables / semantic Tailwind classes.
5. **Git:** work directly in `/Users/lioraccelx/Dev/English_App` on `claude-dev`.
   **Do not commit, push, switch branches or touch `main`.** The reviewer commits after review.
6. **npm inside the sandbox:** `export PATH=/opt/homebrew/bin:$PATH` and add
   `--cache "$TMPDIR/npm-cache"` to `npm install`/`npm uninstall` (network: `registry.npmjs.org`).
   Use `npm install`, never `npm ci`.
7. **Checks before you finish (all must pass):**
   - `npm run build`: succeeds, and **no new warnings** (note the main JS size it prints).
   - `npm test`: all tests pass (17 existed before this plan; new tests are added along the way).
   - `npx eslint <every file you touched>`: no new errors. (Known pre-existing errors elsewhere are OK.)
8. **Docs:** if you add, move or delete files, update `ARCHITECTURE.md`. Tick your batch in `roadmap.md`
   (add the batch line if missing).
9. **Final report** (your last message): files changed, what each item did, check results
   (build size before/after, test count), anything skipped or done differently and why, and a short
   "how to verify by hand" list.

---

## Batch 1: Animation and visual fixes

Items: P1, A1, A2, A3, A4, A5, A6, A7.
Files: `src/index.css`, `tailwind.config.ts`, `src/main.tsx`, `vite.config.ts`, `package.json`,
`src/components/CelebrationFeedback.tsx`, `src/components/Flashcards.tsx`,
`src/components/screens/MatchingGameScreen.tsx`, `src/components/ui/game-button.tsx`,
`src/components/screens/SpellingGameScreen.tsx`, `src/components/screens/LettersScreen.tsx`.

### P1: The Nunito font never loads
Cause: `@import url(fonts.googleapis.com…)` sits after `@tailwind` lines in `src/index.css`; CSS ignores
an `@import` that is not first (the build prints a warning). Also the PWA should work offline.
- Remove that `@import` line.
- Self-host: `npm install @fontsource/nunito` and import only the weights used, in `src/main.tsx`:
  `400, 600, 700, 800, 900` (e.g. `import "@fontsource/nunito/400.css";` …). Latin subset is enough
  (Hebrew text keeps the system fallback, same as today).
- In `vite.config.ts` remove the `fonts.googleapis.com` `runtimeCaching` entry (no longer used).
  `woff2` is already in `globPatterns`, so the fonts get precached.
- Done when: the build has no `@import` warning, and in the browser `document.fonts` contains loaded
  `Nunito` faces with no requests to `fonts.googleapis.com`/`fonts.gstatic.com`.

### A1: Celebration pop-in animation is missing
`CelebrationFeedback.tsx` uses `animate-[scale-in_0.3s_ease-out]`, but no `scale-in` keyframe exists.
- In `tailwind.config.ts` add keyframe `scale-in`: `0% { transform: scale(0.6); opacity: 0 }` →
  `100% { transform: scale(1); opacity: 1 }` and animation `"scale-in": "scale-in 0.3s ease-out"`.
- Use `animate-scale-in` in `CelebrationFeedback.tsx`.

### A2: Celebration restarts on every parent re-render
The effect in `CelebrationFeedback.tsx` depends on `onComplete`, which Matching and Spelling pass as a new
inline function every render. Any re-render while it shows (e.g. speech starting) restarts the timers
and picks a new random message.
- Keep `onComplete` in a ref (`const onCompleteRef = useRef(onComplete); onCompleteRef.current = onComplete;`)
  and make the effect depend on `[show]` only.
- The message is chosen once per `show` false→true transition.
- Add a test `src/test/celebrationFeedback.test.tsx`: render with `show`, re-render with a new
  `onComplete` function, assert the message text didn't change and `onComplete` fired once after 2s
  (use `vi.useFakeTimers()`).

### A3: Duplicate, conflicting `shake` and `wiggle` animations
Both are defined in `src/index.css` (wiggle there loops forever) **and** in `tailwind.config.ts`.
- Delete the `index.css` versions of `@keyframes shake`, `.animate-shake`, `@keyframes wiggle`,
  `.animate-wiggle`. Keep the `tailwind.config.ts` versions (single play).
- Move `float` (used on Home) into `tailwind.config.ts` (`float 3s ease-in-out infinite`) and delete it from `index.css`.
- All animation keyframes should then live in `tailwind.config.ts`, except `speaking-wave`, which stays in
  `index.css` next to the speaking styles.

### A4: No reduced-motion support
Only the speaking underline respects `prefers-reduced-motion`.
- Add to `src/index.css`:
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }
  ```
- In `CelebrationFeedback.tsx` render the confetti layer only with `motion-safe:` (e.g. wrap with a
  `motion-reduce:hidden` class) so reduced-motion users still see the message card, but no flying emoji.
- The speaking outline (`[data-speaking="true"]` outline + glow) must remain visible.

### A5: Swiping a flashcard also flips it
In `Flashcards.tsx`, a swipe calls `go()` on `pointerup`, then the browser still fires `click`, which
toggles `flipped`, so the next card can open on its back.
- Keep a `swipedRef` set to `true` when a swipe was handled; in `onClick`, if `swipedRef.current`,
  reset it and return without flipping or playing the pop.

### A6: Match cards have no flip animation
Flashcards use a real 3D flip; Match cards only scale.
- In `MatchingGameScreen.tsx` render each card as a 3D flip (same technique as `Flashcards.tsx`:
  `[perspective:…]`, inner `[transform-style:preserve-3d]` with `transition-transform duration-500`,
  front face = current "?" face, back face = current revealed content, `[backface-visibility:hidden]`).
- Keep: card sizes, colors per state (hidden / flipped / matched), `disabled` logic, `speechProps(card.id)`
  on the `<button>`, the font-size logic, the emoji fallback for images.
- Move the `getTextStyle` helper out of the `.map()` to module level (pure function).

### A7: Unused animations and expensive transitions
- Delete unused keyframes/classes from `src/index.css`: `bounce-gentle`, `pulse-glow`, `sparkle`,
  `word-highlight` (verify with grep that no `.tsx` uses them first). In `tailwind.config.ts` delete `pop`
  only if unused.
- Replace `transition-all` with targeted transitions on many-element views:
  - `game-button.tsx` base class: `transition-[transform,box-shadow,filter,background-color,color,opacity]`.
  - Spelling keyboard keys, Letters quick grid, Match cards: `transition-transform` / `transition-colors` as fits.
  - Don't chase every occurrence; only these.

**Batch 1 done when:** checks pass, the font loads, the celebration pops in once and keeps one message,
a flashcard swipe never shows the back, Match cards flip in 3D.

---

## Batch 2: Shared building blocks and game timers

Items: C1, C3, C4, C5, C8 (+ a stale-state fix in Matching).
Files: all 5 game screens, `LettersScreen.tsx`, `WordsScreen.tsx`, `SentencesScreen.tsx`,
`LevelSelector.tsx`, `HebrewToggle.tsx`, `src/data/gameRules.ts`, `src/data/vocabulary.ts` (spelling helper only),
new files listed below, `src/test/*`.

### C4a: One shuffle function
- Create `src/lib/random.ts` exporting `shuffle<T>(items: readonly T[]): T[]` (Fisher–Yates, returns a copy).
- Replace the 6 local copies: `vocabulary.ts` (`shuffleArray`), `MatchingGameScreen`, `SpellingGameScreen`,
  `SortingGameScreen`, `SentenceBuilderScreen` (`shuffle`), `ListenPickScreen` (`shuffle`).

### C4b: Use the existing `HebrewToggle` everywhere
Inline copies exist in `LettersScreen`, `WordsScreen`, `SentencesScreen`, `MatchingGameScreen`,
`SpellingGameScreen`. Replace with `<HebrewToggle showHebrew onToggle />`. Markup is identical, so no visual change.
Sorting has no toggle today; don't add one.

### C4c: Use one `LevelSelector` everywhere
Matching (4 levels, string ids), Spelling (5 levels) and Sorting (2 levels) have their own pickers.
- Make `LevelSelector` generic: `levels: { value: T; label: string; icon?: string }[]`, `value: T`,
  `onChange: (v: T) => void`, `T extends string | number`. Width adapts: `max-w-xs` for ≤3 levels, `max-w-md` for more.
- Define the level lists in `gameRules.ts` (see C3) and use the selector in Matching, Spelling, Sorting,
  Builder and Listen. Keep the existing labels/icons (Matching: "Easy (4×4)"… without an icon is fine;
  Spelling: 🌟 Easy, ⭐ Med, 🔥 Hard, 💪 Pro, 🏆 Max; Sorting: "Easy (2)", "Hard (3)").
- Accepted visual change: Matching and Sorting pickers take the shared look.

### C5: One screen layout
- Create `src/components/ScreenLayout.tsx`:
  ```tsx
  <ScreenLayout onBack? showHebrew? onToggleHebrew? className?>{children}</ScreenLayout>
  ```
  Renders `min-h-screen bg-gradient-to-b from-background via-background to-muted pb-28 px-4` (+ `className`),
  and the top row (`pt-4 flex items-center justify-between`): `BackToGamesButton` on the left when `onBack`
  is given, `HebrewToggle` on the right when `onToggleHebrew` is given (`justify-end` when only the toggle).
- Use it in all screens that repeat this wrapper (Home, Games, Letters, Words, Sentences, the 5 games).
  Keep screen-specific padding via `className` (Spelling uses `px-3 sm:px-4 overflow-x-hidden`, Sorting `px-3`).
  Sorting's loading state uses it too.

### C3: All difficulty rules in `gameRules.ts`
Move, **keeping every value identical**:
- Matching `difficultyConfig` (pairs/cols/label) → `MATCHING_LEVELS`.
- Spelling `getDifficultyConfig` (screen) **and** `lengthConfig` inside `vocabularyManager.getWordsForSpelling`
  → one `SPELLING_LEVELS` (missingLetters, minLength, maxLength, label, icon). The manager's helper reads
  min/max from it (Master keeps max 20 in the manager's filter; use `maxLength: 20` and keep the
  screen text as today). Also move the "unlocked letters" counts (5 for level 1, 10 for level 2).
- Sorting: `SORTABLE_CATEGORIES`, basket count and words-per-category per level → `SORTING_LEVELS`.
- Export the `THREE_LEVELS` list from here (re-export from `LevelSelector` for compatibility, or update imports).

### C1: Game timers are never cancelled
Bare `setTimeout`s keep running after leaving a game or changing level/round, then change the new game's state
(e.g. changing level during Builder's 2.2s pause skips a sentence).
- Create `src/hooks/useTimeouts.ts`:
  ```ts
  export const useTimeouts = () => { /* returns stable { set(fn, ms): id, clear(id), clearAll() } */ }
  ```
  Tracks ids in a ref, `clearAll()` on unmount, stable identity (`useMemo`/`useRef`).
- Replace every game `setTimeout` with it:
  - Matching: 1000ms check, 500ms complete.
  - Spelling: 300ms speak, 1500ms reset.
  - Sorting: feedback 800/600ms (replace the `feedbackTimeout` ref), 1500ms celebration.
  - Builder: 2200ms next, 450ms speak.
  - Listen: 1800ms next, 2500ms replay (replace `replayTimer`/`clearReplay`). The 400ms auto-speak effect
    already cleans up; leave it.
- Call `clearAll()` when starting a new game/round or changing level in each game (and also clear any
  "checking"/"solved" flags those timers would have cleared).

### Matching stale state
`handleCardClick` uses `matchedPairs + 1 === config.pairs` from the render closure. Derive completion from
the updated cards instead (e.g. inside the `setCards` updater, or a `useEffect` on `cards` that sets
`gameComplete` when all cards are matched and the deck is not empty).

### C8: Tests
Add in `src/test/`:
- `gameRules.test.ts`: values of `MATCHING_LEVELS`, `SPELLING_LEVELS`, `SORTING_LEVELS` equal the old ones
  (copy the numbers from this repo's current code into the test).
- `random.test.ts`: `shuffle` returns a new array with the same elements; doesn't mutate input.
- `useTimeouts.test.ts`: with fake timers, callbacks don't fire after `clearAll()` or after unmount
  (`renderHook` from `@testing-library/react`).
- Existing tests keep passing (update imports only if a moved symbol requires it).

**Batch 2 done when:** checks pass, no screen looks different except the Matching/Sorting level pickers,
and changing level or leaving a game mid-animation never changes the next game.

---

## Batch 3: Sound effects and speech

Items: S1, S2, S3, S4, S5.
Files: `src/hooks/useSoundEffects.ts`, new `src/lib/audio.ts`, `src/hooks/useSpeech.ts`, `src/pages/Index.tsx`,
game screens, `Flashcards.tsx`, `LettersScreen.tsx`, `WordsScreen.tsx`, `SentencesScreen.tsx`.

### S1: One shared audio context
Every `useSoundEffects()` call creates its own `AudioContext` and never closes it; browsers (iOS Safari
especially) limit how many exist, so after many screen switches sounds can fail.
- Create `src/lib/audio.ts` with a module-level lazy singleton `getAudioContext()` that creates once,
  resumes if `suspended`, and returns `null` if Web Audio is unavailable.
- Unlock for iOS: on the first `pointerdown` anywhere (`{ once: true, capture: true }` listener installed
  by the module on first import), create/resume the context.
- `useSoundEffects` uses it; the hook keeps the same API (`playSuccess`, `playError`, `playPop`, `playFanfare`)
  and returns stable callbacks.
- Export durations: `SFX_MS = { success: 550, error: 450, pop: 100, fanfare: 900 }` (match the note timings).

### S2: Consistent sound rules across games
Rule: **tap/place = pop, correct = success, wrong = error, round/game finished = fanfare.**
Apply exactly these additions (nothing else):
- Matching: flipping a card → `playPop`; mismatch (after the 1s check) → `playError`; all pairs matched → `playFanfare`.
- Spelling: tapping a letter key → `playPop`; finishing the 10th word (when "Next Word" would reload the list) → `playFanfare`.
- Builder: placing a tile (tap or drop) → `playPop`; solving the last sentence of the round → `playFanfare`
  (instead of `playSuccess` for that last one).
- Listen: correct pick on the last word of the round → `playFanfare` (instead of `playSuccess`).
- Sorting and Flashcards already follow the rule; leave them.

### S3: Don't play a sound effect and speech at the same moment
Where a success/error/fanfare sound and speech start together, start the speech after the sound ends
(`SFX_MS.*`, via `useTimeouts` from batch 2):
- Spelling correct: speak after `SFX_MS.success`. Spelling wrong: change 300ms → `SFX_MS.error`.
- Builder correct: speak after `SFX_MS.success` (or `fanfare` on the last one). Builder wrong: 450ms is already fine.
- Listen correct: speak after the sound. Listen wrong: speak the picked word after `SFX_MS.error`; the
  2500ms replay of the target stays.
- Matching: the word is spoken on flip with a short pop; leave that as is.
- Keep total round timings (e.g. Builder 2200ms, Listen 1800ms) unchanged.

### S4: Choose the voice once
`useSpeech` searches all voices on every word, and `Index.tsx` overwrites `speechSynthesis.onvoiceschanged`.
- In `useSpeech.ts` (module level): compute `preferredVoice` once and again on the `voiceschanged` event
  (`addEventListener`, not the `on…` property). Preference: same name list as today (Samantha, Google US English,
  Microsoft Zira, "Female"), but only voices whose `lang` starts with `en`; then any `en-US`; then any `en`.
- Remove the voice-loading effect from `Index.tsx`.
- Keep the existing speech tests passing (`src/test/speechFeedback.test.ts`); add a test that a non-English
  voice is never chosen.

### S5: Same tap-while-speaking behavior everywhere
Letters, Words and Read disable buttons while speaking (`disabled={isSpeaking}`); the games instead
interrupt and replay. Make all screens interrupt and replay:
- Remove `disabled={isSpeaking}` in `LettersScreen` (uppercase/lowercase), `WordsScreen` (main word),
  `SentencesScreen` (word buttons and "Play Sentence"). Tapping during speech cancels and starts the new speech
  (`useSpeech.speak` already cancels).
- In Read, the karaoke highlight must still follow the sentence when "Play Sentence" is used.

**Batch 3 done when:** checks pass; switching screens 30+ times still plays sounds; each game follows the
sound rule; spoken words are never covered by a chime.

---

## Batch 4: Speed and cleanup

Items: P2, P3, P4, P6, C7.
Files: `src/App.tsx`, `src/pages/Index.tsx`, `src/pages/NotFound.tsx`, `vite.config.ts`, `package.json`,
`SortingGameScreen.tsx`, `SentenceBuilderScreen.tsx`, `src/components/ui/*`, unused components, docs.

Record the build output size **before** you start and **after** you finish.

### P4: Remove unused app-wide providers
- `App.tsx`: remove `QueryClientProvider` (react-query is unused), `TooltipProvider` (no tooltips are used),
  and the shadcn `<Toaster />` (`use-toast` is unused; the admin uses `sonner`).
- Remove `react-router-dom`: the app has one page. `App` renders `<Index />` directly. Delete `NotFound.tsx`.
  **Keep `vercel.json`** (deep links still need to serve `index.html`). Update `CLAUDE.md`'s note about
  `BrowserRouter` accordingly (one line). This also removes the two React Router console warnings.

### P3: Load the admin only when needed
- `Index.tsx`: `const AdminLogin = lazy(() => import(...))`, same for `AdminPanel`, wrapped in `<Suspense>`
  with a simple centered "Loading…" fallback.
- Move the `sonner` `<Toaster />` into `AdminPanel` (it's the only user of toasts), so sonner ships in the admin chunk.

### P2: Split the bundle
- Lazy-load each screen except `HomeScreen` (and `Navigation`) with `React.lazy` + one `<Suspense>` around
  `renderScreen()` (fallback: an empty full-height `div` with the same background, so there's no flash of text).
- Preload the game screens after first paint (e.g. `requestIdleCallback`/`setTimeout` calling the same
  `import()` functions) so tapping a game is instant on later navigation and offline.
- Optional: `build.rollupOptions.output.manualChunks` for `react`/`react-dom` into a `vendor` chunk.
- Target: the entry JS chunk is clearly smaller than today's single 669 kB file; report all chunk sizes.

### P6: Smooth dragging in Sort and Build
Both call `setGhost(...)` (React state) on every pointer move, so the whole screen re-renders each move;
Build also re-adds its `window` listeners every render (its `useEffect` has no dependency list).
- Render the ghost element always (hidden when not dragging) and move it with a ref:
  `ghostRef.current.style.transform = translate(...)` inside `requestAnimationFrame`. Use React state only for
  "is dragging" (start/end) and when the hovered drop target **changes** (basket / slot index).
- Build: register `pointermove/up/cancel` once (`useEffect(..., [])`) and read the latest state through refs
  (`placedRef`, `lockedCountRef`, latest `addTile/removeTile/speakWord` via a ref).
- Behavior stays identical: 8px threshold, tap = hear/add, drop targets, reorder, remove by dragging out.

### C7: Delete dead code and unused packages
- Delete unused components: `StarBurst.tsx`, `EncouragementPopup.tsx`, `ProgressBar.tsx`, `NavLink.tsx`,
  and `encouragements`/`getRandomEncouragement` in `vocabulary.ts` if nothing imports them.
- Delete unused shadcn files in `src/components/ui/`. **Verify each with grep before deleting**, because ui files
  import each other (e.g. `sidebar` imports `sheet`, `skeleton`, `tooltip`, …). Candidates found in the audit:
  accordion, alert, aspect-ratio, avatar, breadcrumb, button*, calendar, card, carousel, chart, checkbox,
  collapsible, command, context-menu, drawer, dropdown-menu, form, hover-card, input-otp, menubar,
  navigation-menu, pagination, popover, progress, radio-group, resizable, scroll-area, separator, sheet,
  sidebar, skeleton, slider, toggle-group, toggle, plus `toast.tsx`, `toaster.tsx`, `use-toast.ts`
  (`src/hooks/use-toast.ts` and `src/components/ui/use-toast.ts`) after P4.
  (*`button` may be imported by other kept ui files such as `alert-dialog`/`calendar`; keep anything still imported.)
- Then remove npm packages no longer imported anywhere in `src/` (check each with grep): likely
  `@tanstack/react-query`, `react-router-dom`, `recharts`, `embla-carousel-react`, `cmdk`, `date-fns`,
  `react-day-picker`, `vaul`, `input-otp`, `react-hook-form`, `@hookform/resolvers`, `zod`,
  `react-resizable-panels`, and the `@radix-ui/*` packages whose ui files were deleted.
  Keep `next-themes` (used by `ui/sonner.tsx`), `lovable-tagger` (Lovable still syncs `main`), `vite-plugin-pwa`.
- `npm uninstall … --cache "$TMPDIR/npm-cache"`, then make sure `npm run build` and `npm test` still pass.

**Batch 4 done when:** checks pass, the app behaves the same, the admin still opens (5 taps on the footer
line) and shows toasts, the console has no router warnings, and the report lists before/after chunk sizes.

---

## Batch 5: Data layer

Items: C6, C2, P7.
Files: `src/data/vocabulary.ts` (split), new data files, admin components, `src/test/*`.

### C6: Split `vocabulary.ts` (1,840 lines)
- `src/data/defaultVocabulary.ts`: the default word list (unchanged content).
- `src/data/defaultSentences.ts`: the default sentences.
- `src/data/letters.ts`: `letters`, `letterSounds`, `LetterData`.
- `src/data/vocabularyUtils.ts`: `normalizeToken`, `isPictorialEmoji`, `pickDistractors`, `getDifficultyFromLength`.
- `src/data/vocabulary.ts`: types (`UnifiedWord`, `SentenceData`), the manager, and re-exports of the moved
  symbols so existing imports keep working.

### C2 + P7: Store only the admin's changes
Today the whole list (about 260 kB) is copied into `localStorage`, and on every startup any missing default word
is re-added, so **words deleted in the admin come back after a reload**.

New model:
- **Stable ids for default items**: `id = "w-" + slug(english)` for words, `"s-" + slug(english)` for sentences
  (slug = lowercase, non-alphanumerics → `-`). Must be unique; add a test that asserts uniqueness across defaults
  (if a duplicate exists, append `-2`, deterministically).
- Storage key `abc_fun_overrides_v2` = `{ words: { added: UnifiedWord[], edited: Record<id, Partial<UnifiedWord>>, deleted: string[] }, sentences: { … same } }`.
- Effective list = defaults − deleted + edits applied + added, then the existing `sanitizeIcons` and
  enable-flag defaults (`enabledForSorting`/`enabledForListening` fall back to `enabledForMatching`).
- `addWord` → `added` (generated id). `updateWord` on a default → `edited[id]` (merge); on an added word →
  update it in `added`. `deleteWord` on a default → push to `deleted` (and drop its `edited` entry); on an added
  word → remove from `added`. Same for sentences. `resetToDefaults` clears the key.
- **Migration from v1** (`unified_vocabulary` / `unified_sentences`), once: match stored items to defaults by
  `english.toLowerCase()`; fields that differ → `edited`; stored items not in defaults → `added`; defaults
  missing from the stored list → `deleted`. Save v2, then remove the two v1 keys. Malformed JSON → start
  clean (log once).
- New default words shipped in later versions now appear automatically (they're not in `deleted`).
- Make the manager testable: export `createVocabularyManager(storage: Pick<Storage, "getItem" | "setItem" | "removeItem">)`
  and keep `export const vocabularyManager = createVocabularyManager(localStorage)`.

Tests (`src/test/vocabularyStorage.test.ts`, in-memory storage):
- delete a default word → new manager instance from the same storage → word still gone.
- edit a default word → persists; reset → restored.
- add a word → persists with its id.
- v1 migration: a fake v1 list with one edited, one extra, one missing default → correct v2 result and v1 keys removed.
- stored size: overrides after one edit are tiny (e.g. < 2 kB).
- default ids are unique and stable between two instances.

**Batch 5 done when:** checks pass, admin edits/deletes/adds survive reloads, reset works, and the existing
screens show the same content as before for a user with no edits.

---

## Batch 6: Word photos (owner-approved scope)

Items: P5. Depends on batch 5 (overrides storage).
Files: new `scripts/download-word-images.mjs`, `public/images/words/*`, `src/data/wordImages.ts`,
`src/data/vocabulary.ts`, new `src/lib/imageStore.ts`, new `src/hooks/useWordImage.ts`,
`MatchingGameScreen.tsx`, `src/components/admin/VocabularyManager.tsx`, `vite.config.ts`.

Today Match hot-links 57 Unsplash photos (`characterImages` in `MatchingGameScreen.tsx`). They fail offline and
several are wrong or shared between words. The owner wants: photos stored in the project, and the ability to
replace a word's photo from the admin panel.

### 6.1 Copy the current photos into the project
- Write `scripts/download-word-images.mjs` (Node, no deps): contains the current `characterImages` map,
  downloads each URL (keep `w=200&h=200&fit=crop`) to `public/images/words/<slug>.jpg`, one file per word
  (duplicated URLs are saved per word, so each can be replaced independently). Network: `images.unsplash.com`.
  Skip files that already exist; print a summary.
- Run it once; the images are committed with the batch. Check total size (expected around 1 MB); report it.
- Photo credit: Unsplash license allows this use; add a line to `README.md` ("Word photos from Unsplash").

### 6.2 Data
- Add optional `image?: string` to `UnifiedWord`.
- `src/data/wordImages.ts`: map English word → `/images/words/<slug>.jpg`, applied to default words when
  building the default list (so the mapping lives in data, not in the Match screen). Remove `characterImages`
  from `MatchingGameScreen.tsx`.
- `getWordsForMatching` accepts words that have an `image` **or** a pictorial emoji (so words without an emoji
  can still be used when they have a photo).
- PWA: add `jpg,jpeg,webp` to workbox `globPatterns` so the photos work offline.

### 6.3 Display
- `src/hooks/useWordImage.ts`: `useWordImage(word) → string | undefined`. Plain paths are returned as is;
  `idb:<key>` values are loaded from IndexedDB (6.4) as an object URL (cached in a module-level map,
  revoked when replaced).
- Match image card: show the photo if available, else the emoji, else the word text (current fallback chain;
  keep the `onError` → emoji fallback).

### 6.4 Admin: replace or remove a word's photo
In the word add/edit dialog of `VocabularyManager.tsx`:
- Show the current photo (thumbnail, about 96px) or "No photo".
- **Replace photo**: `<input type="file" accept="image/*">`. Reject files over 10 MB with a toast. Center-crop to a
  square and resize to 256×256 with a canvas, encode `image/webp` at 0.8 (fall back to `image/jpeg` if webp encode
  isn't supported), store the blob in IndexedDB via `src/lib/imageStore.ts` (db `abc-fun-images`, store `images`,
  key = word id), and set the word's `image` to `idb:<word id>` (saved through the normal `updateWord`/`addWord` →
  overrides from batch 5).
- **Remove photo**: sets `image` to `""` (meaning: no photo, use the emoji) and deletes the IndexedDB blob if any.
- **Restore default photo** (only for default words that had one): removes the `image` override.
- In the word list rows, show a small thumbnail (about 32px) when a word has a photo, so wrong photos are easy to spot.
- Add a short note in the dialog: "Photos you upload are saved on this device only."

### 6.5 Photos to review
Add to the final report (and to `roadmap.md` as an open task for the owner) the list of photos the owner should
probably replace: words that shared one URL (Peach/Amy; Knuckles/Chase/Skye/Dog; Shadow/Cat; Door/Blue/Purple;
Dad/Nose; Mom/Mouth) and the franchise characters, which are generic stock photos, not the characters
(Mario, Luigi, Peach, Toad, Bowser, Yoshi, Sonic, Tails, Knuckles, Amy, Shadow, Eggman, Chase, Marshall, Skye,
Rubble, Rocky, Zuma).

Tests:
- `getWordsForMatching` includes a word with `image` and no emoji.
- Default words in `wordImages` get their `image` path; a `""` override removes it.
- `imageStore` and the canvas resize can be left untested (browser APIs); the reviewer checks them by hand.

**Batch 6 done when:** checks pass, there are no `unsplash` URLs left in `src/`, Match photos show with Wi-Fi off
(after one online load), and replacing/removing/restoring a photo in the admin is reflected in Match after a reload.

---

## Deferred (do not do)
- **C9, admin credentials in the client code:** acknowledged by the owner; private home app in early development.
  Revisit later with a proper solution. Do not change `AdminLogin.tsx` credentials logic in any batch.

## Issue index (from the audit)
| ID | Batch | Summary |
|---|---|---|
| P1 | 1 | Nunito font never loads (`@import` after `@tailwind`) |
| P2 | 4 | Single 669 kB JS bundle |
| P3 | 4 | Admin code loaded for every child |
| P4 | 4 | Unused providers and router |
| P5 | 6 | Hot-linked Unsplash photos; move into project + admin replace |
| P6 | 4 | Drag re-renders whole screen on each move |
| P7 | 5 | Whole word list copied into localStorage |
| A1 | 1 | `scale-in` animation missing |
| A2 | 1 | Celebration restarts on re-render |
| A3 | 1 | Duplicate `shake`/`wiggle` definitions |
| A4 | 1 | No reduced-motion support |
| A5 | 1 | Flashcard swipe also flips |
| A6 | 1 | Match cards have no flip animation |
| A7 | 1 | Unused animations, `transition-all` |
| S1 | 3 | New AudioContext per screen, never closed |
| S2 | 3 | Inconsistent sound rules between games |
| S3 | 3 | Sound effects overlap speech |
| S4 | 3 | Voice chosen on every word; no English check |
| S5 | 3 | Tap-while-speaking differs between screens |
| C1 | 2 | Game timers not cancelled |
| C2 | 5 | Deleted words come back after reload |
| C3 | 2 | Difficulty rules scattered/duplicated |
| C4 | 2 | Duplicated shuffle, Hebrew toggle, level picker |
| C5 | 2 | Repeated screen layout |
| C6 | 5 | `vocabulary.ts` too large / mixed |
| C7 | 4 | Dead components, ui files, packages |
| C8 | 2 | Missing tests for rules and timers |
| C9 | n/a | Admin credentials in client: deferred |
