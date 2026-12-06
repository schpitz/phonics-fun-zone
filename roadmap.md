# Tasks
- [x] Add shared audio-source feedback and reliable playback lifecycle.
- [x] Apply to ABC, Words, Flashcards, Read, Match, Spell, Sort, Build, and Listen.
- [x] Test playback lifecycle and verify the pages in the browser.
- [x] Improvement plan Batch 1: animation and visual fixes (self-hosted Nunito, celebration pop-in/restart fix, reduced motion, flashcard swipe, 3D Match flip, unused CSS removed).
- [x] Improvement plan Batch 2: shared building blocks and game timers (one shuffle, HebrewToggle/LevelSelector/ScreenLayout reused everywhere, all difficulty rules in gameRules.ts, useTimeouts cancels game timers, Matching completion fix, +15 tests).
- [x] Improvement plan Batch 3: sound and speech (one shared AudioContext with iOS unlock, same sound rule in every game, speech waits for the chime, English voice chosen once, tapping during speech interrupts and replays on every screen, +3 tests).
- [x] Improvement plan Batch 4: speed and cleanup (no router/providers, admin + screens lazy-loaded with preload, smooth drag in Sort/Build, unused components, shadcn files and 31 npm packages removed).
- [x] Improvement plan Batch 5: data layer (vocabulary.ts split into default/letters/utils files; only admin changes stored in abc_fun_overrides_v2 with stable default ids; deleted words stay deleted; one-time safe migration from the old format; +12 tests).
