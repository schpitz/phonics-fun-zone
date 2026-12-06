import { useState, useCallback, useEffect } from "react";
import { Shuffle, RotateCcw, Trophy } from "lucide-react";
import { GameButton } from "../ui/game-button";
import { ScreenLayout } from "../ScreenLayout";
import { LevelSelector } from "../LevelSelector";
import { vocabularyManager } from "@/data/vocabulary";
import { useSpeech } from "@/hooks/useSpeech";
import { useSoundEffects } from "@/hooks/useSoundEffects";
import { CelebrationFeedback } from "../CelebrationFeedback";
import { MATCHING_LEVELS, MATCHING_LEVEL_OPTIONS, MatchingLevel } from "@/data/gameRules";
import { useTimeouts } from "@/hooks/useTimeouts";
import { shuffle } from "@/lib/random";
import { useWordImage } from "@/hooks/useWordImage";

interface MatchingGameScreenProps {
  showHebrew: boolean;
  onToggleHebrew: () => void;
  onBack: () => void;
}

interface Card {
  id: string;
  content: string;
  image?: string; // word photo: path or "idb:<id>" (resolved by useWordImage)
  type: "english" | "image";
  pairId: string;
  englishWord: string;
  isFlipped: boolean;
  isMatched: boolean;
}

// Dynamic font sizing - maximize size to fill the card
const getTextStyle = (text: string, isMultiWord: boolean): string => {
  if (isMultiWord) {
    // For multi-word: show on 2 lines with larger fonts
    const longestWord = Math.max(...text.split(" ").map((w) => w.length));
    if (longestWord <= 3) return "text-lg sm:text-xl md:text-2xl";
    if (longestWord <= 5) return "text-base sm:text-lg md:text-xl";
    if (longestWord <= 7) return "text-sm sm:text-base md:text-lg";
    return "text-xs sm:text-sm md:text-base";
  }
  // Single word: maximize font size - be aggressive
  const len = text.length;
  if (len <= 3) return "text-2xl sm:text-3xl md:text-4xl";
  if (len <= 4) return "text-xl sm:text-2xl md:text-3xl";
  if (len <= 5) return "text-lg sm:text-xl md:text-2xl";
  if (len <= 6) return "text-base sm:text-lg md:text-xl";
  if (len <= 7) return "text-sm sm:text-base md:text-lg";
  if (len <= 9) return "text-xs sm:text-sm md:text-base";
  return "text-[11px] sm:text-xs md:text-sm";
};

// Back face of an image card: photo if available, else emoji, else the word text.
// A photo that fails to load falls back to the emoji (or word) through the hidden span.
const ImageCardFace = ({ image, emoji, englishWord }: { image?: string; emoji: string; englishWord: string }) => {
  const photo = useWordImage({ image });
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [photo]);
  const fallback = emoji || englishWord;
  const fallbackClass = emoji
    ? "text-4xl sm:text-5xl md:text-6xl"
    : `${getTextStyle(englishWord, englishWord.includes(" "))} font-black text-center`;
  if (photo && !failed) {
    return (
      <img
        src={photo}
        alt={englishWord}
        className="w-full h-full object-cover rounded-xl"
        onError={() => setFailed(true)}
      />
    );
  }
  return <span className={fallbackClass}>{fallback}</span>;
};

export const MatchingGameScreen = ({
  showHebrew,
  onToggleHebrew,
  onBack,
}: MatchingGameScreenProps) => {
  const [difficulty, setDifficulty] = useState<MatchingLevel>("easy");
  const [cards, setCards] = useState<Card[]>([]);
  const [selectedCards, setSelectedCards] = useState<Card[]>([]);
  const [matchedPairs, setMatchedPairs] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [gameComplete, setGameComplete] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const { speakWord, speechProps } = useSpeech();
  const { playSuccess, playError, playPop, playFanfare } = useSoundEffects();

  const config = MATCHING_LEVELS[difficulty];
  const timeouts = useTimeouts();

  const initializeGame = useCallback(() => {
    timeouts.clearAll();
    setIsChecking(false);
    setShowCelebration(false);
    const selectedWords = vocabularyManager.getWordsForMatching(config.pairs);
    
    const newCards: Card[] = [];
    selectedWords.forEach((word, index) => {
      // English card
      newCards.push({
        id: `en-${index}`,
        content: word.english,
        type: "english",
        pairId: `pair-${index}`,
        englishWord: word.english,
        isFlipped: false,
        isMatched: false,
      });
      // Image card
      newCards.push({
        id: `img-${index}`,
        content: word.emoji,
        image: word.image,
        type: "image",
        pairId: `pair-${index}`,
        englishWord: word.english,
        isFlipped: false,
        isMatched: false,
      });
    });

    setCards(shuffle(newCards));
    setSelectedCards([]);
    setMatchedPairs(0);
    setGameComplete(false);
  }, [config.pairs, timeouts]);

  useEffect(() => {
    initializeGame();
  }, [initializeGame]);

  // Game is complete when every card of a non-empty deck is matched
  useEffect(() => {
    if (cards.length > 0 && cards.every((c) => c.isMatched)) {
      timeouts.set(() => setGameComplete(true), 500);
    }
  }, [cards, timeouts]);

  const handleCardClick = (card: Card) => {
    if (isChecking || card.isFlipped || card.isMatched || selectedCards.length >= 2) {
      return;
    }

    // Always speak the English word when clicking any card
    speakWord(card.englishWord, card.id);
    playPop();

    const newCards = cards.map((c) =>
      c.id === card.id ? { ...c, isFlipped: true } : c
    );
    setCards(newCards);

    const newSelected = [...selectedCards, card];
    setSelectedCards(newSelected);

    if (newSelected.length === 2) {
      setIsChecking(true);
      
      timeouts.set(() => {
        const [first, second] = newSelected;
        
        if (first.pairId === second.pairId) {
          // Match found!
          setCards((prev) =>
            prev.map((c) =>
              c.pairId === first.pairId ? { ...c, isMatched: true } : c
            )
          );
          setMatchedPairs((prev) => prev + 1);
          setShowCelebration(true);
          // Last pair of the round gets the fanfare instead of the normal success chime
          if (cards.every((c) => c.isMatched || c.pairId === first.pairId)) playFanfare();
          else playSuccess();
        } else {
          // No match - flip cards back
          playError();
          setCards((prev) =>
            prev.map((c) =>
              c.id === first.id || c.id === second.id
                ? { ...c, isFlipped: false }
                : c
            )
          );
        }
        
        setSelectedCards([]);
        setIsChecking(false);
      }, 1000);
    }
  };

  const handleDifficultyChange = (newDifficulty: MatchingLevel) => {
    setDifficulty(newDifficulty);
  };

  return (
    <ScreenLayout onBack={onBack} showHebrew={showHebrew} onToggleHebrew={onToggleHebrew}>
      {/* Celebration feedback */}
      <CelebrationFeedback 
        show={showCelebration} 
        onComplete={() => setShowCelebration(false)} 
      />

      {/* Header */}
      <div className="mt-2 text-center">
        <h2 className="text-2xl font-black text-foreground">
          Match Words & Pictures! 🎯
        </h2>
        <p className="text-muted-foreground font-semibold mt-1">
          Find matching pairs: {matchedPairs}/{config.pairs}
        </p>
      </div>

      {/* Difficulty selector */}
      <LevelSelector value={difficulty} onChange={handleDifficultyChange} levels={MATCHING_LEVEL_OPTIONS} />

      {/* Game complete celebration */}
      {gameComplete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-3xl p-8 text-center shadow-soft animate-bounce-in max-w-sm">
            <Trophy className="h-20 w-20 text-success mx-auto mb-4" />
            <h3 className="text-3xl font-black text-foreground mb-2">
              Amazing! 🎉
            </h3>
            <p className="text-xl text-muted-foreground mb-6">
              You matched all the pairs!
            </p>
            <GameButton
              variant="accent"
              size="lg"
              onClick={initializeGame}
              className="gap-2"
            >
              <RotateCcw className="h-5 w-5" />
              Play Again
            </GameButton>
          </div>
        </div>
      )}

      {/* Card grid */}
      <div 
        className={`mt-6 grid gap-2 md:gap-3 max-w-lg mx-auto relative`}
        style={{ gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))` }}
      >
        {cards.map((card) => {
          // Check if word contains multiple words (spaces)
          const hasMultipleWords = card.content.includes(" ");
          const words = card.content.split(" ");
          const revealed = card.isFlipped || card.isMatched;

          return (
            <button
              key={card.id}
              {...speechProps(card.id)}
              onClick={() => handleCardClick(card)}
              disabled={card.isFlipped || card.isMatched || isChecking}
              className={`
                group aspect-square rounded-2xl font-black p-0
                transition-transform duration-300 [perspective:600px]
                ${
                  card.isMatched
                    ? "scale-95"
                    : card.isFlipped
                    ? "scale-105"
                    : "hover:scale-105 active:translate-y-1"
                }
              `}
            >
              <div
                className={`relative w-full h-full transition-transform duration-500 [transform-style:preserve-3d] ${
                  revealed ? "[transform:rotateY(180deg)]" : ""
                }`}
              >
                {/* Front face: hidden "?" card */}
                <div className="absolute inset-0 [backface-visibility:hidden] rounded-2xl flex items-center justify-center p-1 bg-secondary text-secondary-foreground shadow-button group-active:shadow-none">
                  <span className="text-3xl sm:text-4xl md:text-5xl">?</span>
                </div>
                {/* Back face: revealed content */}
                <div
                  className={`absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)] rounded-2xl flex items-center justify-center p-1 transition-colors duration-300 ${
                    card.isMatched
                      ? "bg-accent text-accent-foreground opacity-60"
                      : "bg-primary text-primary-foreground shadow-glow-primary"
                  }`}
                >
                  {card.type === "image" ? (
                    <ImageCardFace image={card.image} emoji={card.content} englishWord={card.englishWord} />
                  ) : hasMultipleWords ? (
                    <span className={`${getTextStyle(card.content, true)} font-black leading-none text-center flex flex-col`}>
                      {words.slice(0, 2).map((word, i) => (
                        <span key={i}>{word}</span>
                      ))}
                    </span>
                  ) : (
                    <span className={`${getTextStyle(card.content, false)} font-black text-center whitespace-nowrap`}>
                      {card.content}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Controls */}
      <div className="mt-6 flex justify-center gap-4">
        <GameButton
          variant="accent"
          size="lg"
          onClick={initializeGame}
          className="gap-2"
        >
          <Shuffle className="h-5 w-5" />
          New Game
        </GameButton>
      </div>

      {/* Instructions */}
      <div className="mt-6 text-center text-muted-foreground">
        <p className="text-sm">
          Match English words with their pictures! 🖼️
        </p>
      </div>
    </ScreenLayout>
  );
};
