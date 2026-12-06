// One shared Web Audio context for the whole app (browsers, iOS Safari especially,
// limit how many AudioContexts can exist).

/** How long each sound effect lasts (ms). Speech that follows a chime waits this long. */
export const SFX_MS = { success: 550, error: 450, pop: 100, fanfare: 900 } as const;

let ctx: AudioContext | null = null;

/** Lazily creates the single AudioContext, resumes it if suspended, or returns null if unsupported. */
export const getAudioContext = (): AudioContext | null => {
  try {
    if (!ctx) {
      const Ctor: typeof AudioContext | undefined =
        typeof window !== "undefined"
          ? window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
          : undefined;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
};

// iOS only allows audio after a user gesture: unlock on the first tap anywhere.
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", () => { getAudioContext(); }, { once: true, capture: true });
}
