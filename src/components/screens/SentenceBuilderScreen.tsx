import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Volume2, Shuffle, Undo2 } from "lucide-react";
import { GameButton } from "../ui/game-button";
import { vocabularyManager, SentenceData, normalizeToken } from "@/data/vocabulary";
import { getBuilderConfig, BUILDER_ROUND, THREE_LEVELS, ThreeLevel } from "@/data/gameRules";
import { useSpeech } from "@/hooks/useSpeech";
import { useSoundEffects } from "@/hooks/useSoundEffects";
import { SFX_MS } from "@/lib/audio";
import { CelebrationFeedback } from "../CelebrationFeedback";
import { LevelSelector } from "../LevelSelector";
import { ScreenLayout } from "../ScreenLayout";
import { useTimeouts } from "@/hooks/useTimeouts";
import { shuffle } from "@/lib/random";

interface Props {
  showHebrew: boolean;
  onToggleHebrew: () => void;
  onBack: () => void;
}

interface Tile {
  id: number;
  text: string;
  emoji?: string;
}

export const SentenceBuilderScreen = ({ showHebrew, onToggleHebrew, onBack }: Props) => {
  const [level, setLevel] = useState<ThreeLevel>(1);
  const [sentences, setSentences] = useState<SentenceData[]>(() =>
    vocabularyManager.getSentencesByLength(getBuilderConfig(1).sentenceLength, BUILDER_ROUND)
  );
  const [index, setIndex] = useState(0);
  const [placed, setPlaced] = useState<Tile[]>([]);
  const [checked, setChecked] = useState<boolean[] | null>(null);
  const [solved, setSolved] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const { speakWord, speak, speechProps } = useSpeech();
  const { playSuccess, playError, playPop, playFanfare } = useSoundEffects();
  const timeouts = useTimeouts();

  const cfg = getBuilderConfig(level);
  const sentence = sentences[index];

  const tiles: Tile[] = useMemo(() => {
    if (!sentence) return [];
    const words = sentence.words;
    const base = words.map((text, i) => ({
      id: i,
      text,
      emoji: cfg.showPictures ? vocabularyManager.findWord(text)?.emoji : undefined,
    }));
    const lower = new Set(words.map(normalizeToken));
    const extras = shuffle(
      vocabularyManager.getAllWords().filter((w) => !w.english.includes(" ") && w.english.length <= 6 && !lower.has(w.english.toLowerCase()))
    )
      .slice(0, cfg.extraTiles)
      .map((w, i) => ({ id: 100 + i, text: w.english.toLowerCase() }));
    return shuffle([...base, ...extras]);
  }, [sentence, cfg.showPictures, cfg.extraTiles]);

  const resetSentence = useCallback(() => {
    timeouts.clearAll();
    setShowCelebration(false);
    setChecked(null);
    setSolved(false);
    setPlaced([]);
  }, [timeouts]);

  useEffect(() => {
    if (!sentence) return;
    if (cfg.prefillFirst) {
      const first = tiles.find((t) => t.id === 0);
      setPlaced(first ? [first] : []);
    } else setPlaced([]);
    setChecked(null);
    setSolved(false);
  }, [tiles, sentence, cfg.prefillFirst]);

  const loadRound = (lvl: ThreeLevel) => {
    setSentences(vocabularyManager.getSentencesByLength(getBuilderConfig(lvl).sentenceLength, BUILDER_ROUND));
    setIndex(0);
    resetSentence();
  };

  const changeLevel = (l: ThreeLevel) => {
    setLevel(l);
    loadRound(l);
  };

  const lockedCount = cfg.prefillFirst ? 1 : 0;
  const available = tiles.filter((t) => !placed.some((p) => p.id === t.id));

  const addTile = (t: Tile) => {
    if (solved) return;
    playPop();
    speakWord(t.text.replace(/[!.,?]/g, ""), `tile-${t.id}`);
    setChecked(null);
    setPlaced((p) => [...p, t]);
  };

  const removeTile = (i: number) => {
    if (solved || i < lockedCount) return;
    setChecked(null);
    setPlaced((p) => p.filter((_, idx) => idx !== i));
  };

  // ---- Pointer drag (mouse + touch) ----
  const dragRef = useRef<{ tile: Tile; from: "bank" | "answer"; index: number; sx: number; sy: number; moved: boolean } | null>(null);
  // The floating tile is moved through a ref (no React re-render per pointer move);
  // state only tracks "is dragging" (dragText) and which slot is hovered.
  const [dragText, setDragText] = useState<string | null>(null);
  const [dropSlot, setDropSlot] = useState<number | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  // Latest values for the window listeners, which are registered only once.
  const latest = useRef({ placed, lockedCount, addTile, removeTile, speakWord, playPop });
  latest.current = { placed, lockedCount, addTile, removeTile, speakWord, playPop };

  const startDrag = (e: React.PointerEvent, tile: Tile, from: "bank" | "answer", index: number) => {
    if (solved || (from === "answer" && index < lockedCount)) return;
    dragRef.current = { tile, from, index, sx: e.clientX, sy: e.clientY, moved: false };
  };

  useEffect(() => {
    const place = (x: number, y: number) => {
      if (ghostRef.current) {
        ghostRef.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(1.1)`;
      }
    };
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8) return;
      e.preventDefault();
      if (!d.moved) {
        // place the tile before it becomes visible, so it never flashes at the old spot
        d.moved = true;
        place(e.clientX, e.clientY);
        setDragText(d.tile.text);
      } else {
        const { clientX: x, clientY: y } = e;
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          place(x, y);
        });
      }
      const { placed } = latest.current;
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const zone = el?.closest("[data-drop]")?.getAttribute("data-drop");
      if (zone === "answer") {
        const slotAttr = el?.closest("[data-slot]")?.getAttribute("data-slot");
        setDropSlot(slotAttr != null ? Number(slotAttr) : placed.length);
      } else {
        setDropSlot(null);
      }
    };
    const up = (e: PointerEvent) => {
      const d = dragRef.current;
      dragRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setDragText(null);
      setDropSlot(null);
      if (!d) return;
      const { lockedCount, addTile, removeTile, speakWord, playPop } = latest.current;
      if (!d.moved) {
        if (d.from === "bank") addTile(d.tile);
        else speakWord(d.tile.text.replace(/[!.,?]/g, ""), `tile-${d.tile.id}`);
        return;
      }
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const zone = el?.closest("[data-drop]")?.getAttribute("data-drop");
      const slotAttr = el?.closest("[data-slot]")?.getAttribute("data-slot");
      if (zone === "answer") {
        playPop();
        speakWord(d.tile.text.replace(/[!.,?]/g, ""), `tile-${d.tile.id}`);
        setChecked(null);
        setPlaced((p) => {
          const list = d.from === "answer" ? p.filter((_, i) => i !== d.index) : [...p];
          let at = slotAttr != null ? Number(slotAttr) : list.length;
          at = Math.max(lockedCount, Math.min(at, list.length));
          list.splice(at, 0, d.tile);
          return list;
        });
      } else if (d.from === "answer") {
        removeTile(d.index);
      }
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const undo = () => {
    if (solved || placed.length <= lockedCount) return;
    setChecked(null);
    setPlaced((p) => p.slice(0, -1));
  };

  const check = () => {
    if (!sentence || solved) return;
    const target = sentence.words.map(normalizeToken);
    const marks = placed.map((t, i) => normalizeToken(t.text) === target[i]);
    const ok = placed.length === target.length && marks.every(Boolean);
    // Read what the child actually built, in the order the tiles were placed.
    const spoken = placed
      .map((t) => t.text.replace(/[!.,?]/g, ""))
      .join(" ")
      .trim();
    if (ok) {
      setSolved(true);
      const isLast = index + 1 >= sentences.length;
      if (isLast) playFanfare();
      else playSuccess();
      setShowCelebration(true);
      timeouts.set(() => speak(spoken, 0.5, false, "builder-answer"), isLast ? SFX_MS.fanfare : SFX_MS.success);
      timeouts.set(() => {
        setShowCelebration(false);
        if (index + 1 < sentences.length) setIndex(index + 1);
        else loadRound(level);
      }, 2200);
    } else {
      setChecked(marks);
      playError();
      if (spoken) timeouts.set(() => speak(spoken, 0.5, false, "builder-answer"), 450);
    }
  };

  const tileSize = cfg.sentenceLength >= 5 ? "text-lg sm:text-xl px-3 py-2" : "text-xl sm:text-2xl px-4 py-3";

  return (
    <ScreenLayout onBack={onBack} showHebrew={showHebrew} onToggleHebrew={onToggleHebrew}>
      <div className="mt-2 text-center">
        <h2 className="text-2xl font-black text-foreground">Build the Sentence! 🧱</h2>
        <p className="text-muted-foreground font-semibold mt-1">
          {sentence ? `${index + 1} / ${sentences.length}` : ""}
        </p>
      </div>

      <LevelSelector value={level} onChange={changeLevel} levels={THREE_LEVELS} />

      {!sentence ? (
        <p className="mt-10 text-center text-muted-foreground font-bold">No sentences available for this level.</p>
      ) : (
        <div className="max-w-2xl mx-auto">
          <div className="mt-5 flex flex-col items-center gap-2">
            <GameButton
              variant="accent"
              size="lg"
              {...speechProps("builder-hint")}
              onClick={() => speak(sentence.english, 0.5, false, "builder-hint")}
              className="rounded-full h-16 w-16 p-0 glow-accent"
              aria-label="Hear the sentence"
            >
              <Volume2 className="h-8 w-8" />
            </GameButton>
            {showHebrew && (
              <p className="text-xl text-muted-foreground font-bold text-center" dir="rtl">{sentence.hebrew}</p>
            )}
          </div>

          {/* Answer row */}
          <div
            {...speechProps("builder-answer")}
            data-drop="answer"
            className={`mt-5 min-h-[5rem] bg-card rounded-3xl p-3 shadow-soft border-4 border-dashed flex flex-wrap justify-center items-center gap-2 transition-all
              ${solved ? "border-success" : dropSlot !== null ? "border-accent ring-4 ring-accent/40" : "border-border"}`}
          >
            {placed.length === 0 && <span className="text-muted-foreground font-semibold">Tap the words below</span>}
            {placed.map((t, i) => {
              const mark = checked?.[i];
              return (
                <span key={`${t.id}-${i}`} className="contents">
                  {dropSlot === i && <span className="w-2 h-12 rounded-full bg-accent animate-pulse" />}
                  <span data-slot={i} className="flex flex-col items-center gap-1">
                    <button
                      {...speechProps(`tile-${t.id}`)}
                      onClick={() => { if (i < lockedCount || solved) speakWord(t.text, `tile-${t.id}`); }}
                      onPointerDown={(e) => startDrag(e, t, "answer", i)}
                      style={{ touchAction: "none" }}
                      className={`relative rounded-2xl font-black transition-all select-none ${i < lockedCount ? "" : "cursor-grab"} ${tileSize}
                        ${solved || mark === true ? "bg-success text-success-foreground" : mark === false ? "bg-destructive text-destructive-foreground" : i < lockedCount ? "bg-muted text-foreground" : "bg-primary text-primary-foreground"}`}
                    >
                      {i >= lockedCount && !solved && (
                        <span
                          role="button"
                          aria-label="Remove word"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            removeTile(i);
                          }}
                          className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-destructive text-destructive-foreground text-sm font-black flex items-center justify-center shadow-soft cursor-pointer hover:scale-110"
                        >
                          ×
                        </span>
                      )}
                      {t.text}
                    </button>
                    <span className="h-6 w-6 rounded-full bg-accent text-accent-foreground text-xs font-black flex items-center justify-center shadow-soft">
                      {i + 1}
                    </span>
                  </span>
                </span>
              );
            })}
            {dropSlot !== null && dropSlot >= placed.length && <span className="w-2 h-12 rounded-full bg-accent animate-pulse" />}
          </div>

          {/* Tile bank */}
          <div data-drop="bank" className="mt-6 min-h-[4rem] flex flex-wrap justify-center gap-3">
            {available.map((t) => (
              <button
                key={t.id}
                {...speechProps(`tile-${t.id}`)}
                onPointerDown={(e) => startDrag(e, t, "bank", -1)}
                style={{ touchAction: "none" }}
                className={`cursor-grab select-none rounded-2xl font-black bg-card text-foreground shadow-button border-2 border-border hover:scale-105 active:scale-95 transition-transform flex items-center gap-2 ${tileSize}`}
              >
                {t.emoji && <span className="text-2xl">{t.emoji}</span>}
                {t.text}
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-center gap-3">
            <GameButton variant="success" size="lg" onClick={check} disabled={solved || placed.length === 0} className="min-w-[10rem] text-xl">
              Check
            </GameButton>
            <GameButton variant="ghost" size="lg" onClick={undo} disabled={solved || placed.length <= lockedCount} aria-label="Undo">
              <Undo2 className="h-6 w-6" />
            </GameButton>
          </div>

        </div>
      )}

      <div className="mt-8 flex justify-center">
        <GameButton variant="accent" size="sm" onClick={() => loadRound(level)} className="gap-2">
          <Shuffle className="h-4 w-4" />
          New Sentences
        </GameButton>
      </div>

      <div
        ref={ghostRef}
        aria-hidden="true"
        className={`fixed left-0 top-0 z-50 pointer-events-none rounded-2xl font-black bg-primary text-primary-foreground shadow-button px-4 py-3 text-xl ${dragText === null ? "hidden" : ""}`}
      >
        {dragText}
      </div>

      <CelebrationFeedback show={showCelebration} />
    </ScreenLayout>
  );
};
