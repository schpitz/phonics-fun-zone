# Project Architecture

Client-only React + Vite + TypeScript single-page app. No server or database: all content ships in the bundle and admin edits persist in `localStorage`.

## Top-level

```text
/
├── index.html            App shell, title + meta tags
├── vite.config.ts        Vite config, `@` alias -> src, VitePWA (manifest, offline cache)
├── vitest.config.ts      Test runner config (jsdom, src/test/setup.ts)
├── tailwind.config.ts    Theme tokens, all custom keyframes (confetti-burst, scale-in, wiggle, float, ...)
├── components.json       shadcn/ui generator config
├── public/               Static assets: favicon, PWA icons (192/512), robots.txt,
│                         images/words/<slug>.jpg (54 word photos, precached for offline)
├── scripts/              download-word-images.mjs (one-off: copies the Unsplash photos into public/images/words)
├── README.md             User-facing overview + per-screen logic
├── ARCHITECTURE.md       This file: file organization
├── CODEX.md              Detailed data flow / implementation notes
├── AGENTS.md             Short architecture rules for contributors/agents
└── src/
```

## src/

```text
src/
├── main.tsx              React entry; mounts <App/>
├── App.tsx               Renders <Index/> directly (no router, no providers)
├── index.css             Design tokens (HSL CSS variables), global styles,
│                         shared speaking effect for [data-speaking="true"]
├── pages/
│   └── Index.tsx         Screen state machine: holds current Screen, renders
│                         the matching screen + bottom Navigation + admin overlay.
│                         Only HomeScreen + Navigation are in the entry chunk; every
│                         other screen and the admin are React.lazy chunks (screens
│                         are preloaded when the browser is idle after first paint)
├── data/
│   ├── screens.ts        `Screen` union type and GAME_SCREENS list
│   ├── vocabulary.ts     Types (UnifiedWord, SentenceData), `createVocabularyManager(storage)`
│   │                     and the `vocabularyManager` singleton: effective list = defaults −
│   │                     deleted + edits + added, per-screen flags, query helpers
│   │                     (getWordsForX, getDistractors, getSentencesByLength, findWord),
│   │                     overrides storage + one-time v1 migration. Re-exports the helpers
│   │                     and letter data below so old imports keep working
│   ├── defaultVocabulary.ts  Default word list (content only, no ids)
│   ├── defaultSentences.ts   Default sentences (content only, no ids)
│   ├── wordImages.ts     Default photo path per English word (`defaultWordImages`, `getDefaultImage`);
│   │                     applied to default words in getDefaultWords as `image`
│   ├── letters.ts        `letters`, `letterSounds`, `LetterData`
│   ├── vocabularyUtils.ts normalizeToken, isPictorialEmoji, pickDistractors,
│   │                     getDifficultyFromLength, slugify
│   └── gameRules.ts      All difficulty rules: MATCHING_LEVELS, SPELLING_LEVELS
│                         (+ unlocked letters, picker options), SORTING_LEVELS +
│                         SORTABLE_CATEGORIES, Build/Listen configs, THREE_LEVELS
├── hooks/
│   ├── useSpeech.ts      Browser TTS wrapper: rates, English voice chosen once at module
│   │                     level (pickPreferredVoice, refreshed on `voiceschanged`),
│   │                     word-boundary index, speakingSource + speechProps(source),
│   │                     cross-instance cancel, unmount guard. Tapping during speech
│   │                     interrupts and replays (no screen disables buttons)
│   ├── useSoundEffects.ts Web Audio tones: success, error, pop, fanfare (stable
│   │                     callbacks, all on the shared context from lib/audio.ts)
│   ├── useWordImage.ts   `useWordImage(word)` → photo URL: plain paths as is, `idb:<id>` loaded
│   │                     from IndexedDB as an object URL (module-level cache, `invalidateWordImage`)
│   └── useTimeouts.ts    Tracked setTimeout for games: set/clear/clearAll, all
│                         cancelled on unmount; clearAll() on level change / new round
├── components/
│   ├── Navigation.tsx        5-tab bottom bar (Games tab active inside games)
│   ├── BackToGamesButton.tsx "← Back" to the Games hub, used in each game
│   ├── ScreenLayout.tsx      Shared page wrapper (gradient, nav padding, Back + Hebrew row)
│   ├── LevelSelector.tsx     Shared generic difficulty picker (all 5 games)
│   ├── HebrewToggle.tsx      Show/hide Hebrew translations
│   ├── CelebrationFeedback.tsx Confetti burst, auto-hides within 2s
│   ├── Flashcards.tsx        Flip-card mode used by WordsScreen
│   ├── screens/              One file per screen
│   │   ├── HomeScreen.tsx         Menu + hidden 5-tap admin trigger
│   │   ├── LettersScreen.tsx      ABC
│   │   ├── WordsScreen.tsx        Words (Grid / Flashcards)
│   │   ├── SentencesScreen.tsx    Read-along
│   │   ├── GamesScreen.tsx        Games hub
│   │   ├── MatchingGameScreen.tsx
│   │   ├── SpellingGameScreen.tsx
│   │   ├── SortingGameScreen.tsx
│   │   ├── SentenceBuilderScreen.tsx
│   │   └── ListenPickScreen.tsx
│   ├── admin/
│   │   ├── AdminLogin.tsx         Credential gate, lockout, session
│   │   ├── AdminPanel.tsx         Tabs container + the sonner <Toaster/> (admin chunk only)
│   │   ├── VocabularyManager.tsx  Word CRUD + per-screen toggles
│   │   └── SentencesManager.tsx   Sentence CRUD + builder toggle
│   └── ui/                   Only the shadcn/ui primitives still in use (alert-dialog, badge,
│                             button, dialog, input, label, select, sonner, switch, table,
│                             tabs, textarea) plus game-button.tsx (kid-sized buttons)
│                             plus game-button.tsx (kid-sized button variants)
├── lib/
│   ├── utils.ts          `cn()` class merge helper
│   ├── random.ts         `shuffle()` (the single Fisher–Yates copy)
│   ├── imageStore.ts     IndexedDB wrapper (db `abc-fun-images`, store `images`, key = word id) for
│   │                     photos uploaded in the admin + `resizeToSquareBlob` (256×256 webp/jpeg)
│   └── audio.ts          Shared lazy AudioContext singleton `getAudioContext()` (resumes
│                         if suspended, null if unsupported, unlocked on first pointerdown
│                         for iOS) + `SFX_MS` sound durations used to delay speech
└── test/                 Vitest suites
    ├── setup.ts               jsdom setup
    ├── vocabularyStorage.test.ts Overrides storage: delete/edit/add persist, reset, v1 migration, id uniqueness
    ├── wordImages.test.ts     Default photos, "" override, restore default photo, Match accepts photo-only words
    ├── newGames.test.ts       Build/Listen rules + vocabulary helpers
    ├── gameRules.test.ts      Matching/Spelling/Sorting level values
    ├── random.test.ts         shuffle copies, keeps elements
    ├── useTimeouts.test.ts    Timers cancelled by clearAll() and unmount
    ├── pictorialIcons.test.ts Icon sanitizing (no "=" style signs)
    ├── speechFeedback.test.ts Speaking-source lifecycle
    ├── voiceSelection.test.ts Voice picker never chooses a non-English voice
    └── example.test.ts
```

## How it fits together

```text
Navigation / HomeScreen / GamesScreen
        │ onNavigate(screen)
        ▼
pages/Index.tsx ── renders ──► components/screens/<Screen>.tsx
                                   │ reads words/sentences
                                   ├──► data/vocabulary.ts ◄── admin/* (edits, saved to localStorage)
                                   │ rules
                                   ├──► data/gameRules.ts
                                   │ audio
                                   ├──► hooks/useSpeech.ts  (TTS + speechProps glow)
                                   └──► hooks/useSoundEffects.ts
```

## Data storage model
Defaults ship in the bundle with stable ids (`w-<slug of english>`, `s-<slug>`; a repeated slug gets `-2`).
`localStorage` holds only the admin's changes, under `abc_fun_overrides_v2`:

```json
{
  "words": { "added": [ { "id": "a-k3j2h1g", "english": "Zebra", "...": "full word" } ],
             "edited": { "w-hippo": { "hebrew": "..." } },
             "deleted": ["w-rhino"] },
  "sentences": { "added": [], "edited": {}, "deleted": [] }
}
```

No edits means the key is absent. Deleted defaults stay deleted; new defaults shipped later appear
automatically. Old format (`unified_vocabulary` / `unified_sentences`) is migrated once on first load
and removed only after v2 was written; if migration fails the old keys stay untouched.
`edited` holds partial objects, so an optional field such as word `image` needs no storage change.

### Word photos
`UnifiedWord.image` is a path (`/images/words/dog.jpg`, from `wordImages.ts`), `idb:<word id>` (photo uploaded in
the admin) or `""` (no photo, use the emoji). Uploads are center-cropped, resized to 256×256 and kept as a Blob in
IndexedDB (`abc-fun-images`) on that device only; the word's `image` override points at it. "Restore default photo"
removes the `image` override (`restoreDefaultImage`). The photos in `public/images/words` are precached by the PWA
(`jpg,jpeg,webp` in workbox `globPatterns`).

## Conventions
- No router and no app-wide providers; vite builds `vendor` (react) + one lazy chunk per screen/admin. Add new shadcn files with the generator only when needed.
- No URL routing between screens; `Index.tsx` switches on the `Screen` id from `data/screens.ts`.
- Every screen uses `ScreenLayout`; game timers go through `useTimeouts` (never a bare `setTimeout`).
- Every screen reads content only through `vocabulary.ts` helpers, so admin toggles apply everywhere.
- Sound rule in all games: tap/place = pop, correct = success, wrong = error, round done = fanfare. Speech that follows a chime starts after `SFX_MS.*` via `useTimeouts`.
- Every spoken, tappable element uses `speechProps(sourceId)` so the speaking glow is identical app-wide.
- Colors come from CSS variables in `index.css`; components use semantic Tailwind classes.
- Rules worth protecting (difficulty sizes, filters) are tested in `src/test/`.
