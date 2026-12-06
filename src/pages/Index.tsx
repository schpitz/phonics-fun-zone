import { lazy, Suspense, useState, useEffect, useRef } from "react";
import { Navigation } from "@/components/Navigation";
import { HomeScreen } from "@/components/screens/HomeScreen";
import type { Screen } from "@/data/screens";

// Everything except Home is loaded on demand so the first load stays small.
const importAdminLogin = () => import("@/components/admin/AdminLogin");
const importAdminPanel = () => import("@/components/admin/AdminPanel");
const importLetters = () => import("@/components/screens/LettersScreen");
const importWords = () => import("@/components/screens/WordsScreen");
const importSentences = () => import("@/components/screens/SentencesScreen");
const importGames = () => import("@/components/screens/GamesScreen");
const importMatching = () => import("@/components/screens/MatchingGameScreen");
const importSpelling = () => import("@/components/screens/SpellingGameScreen");
const importSorting = () => import("@/components/screens/SortingGameScreen");
const importBuilder = () => import("@/components/screens/SentenceBuilderScreen");
const importListening = () => import("@/components/screens/ListenPickScreen");

const AdminLogin = lazy(() => importAdminLogin().then((m) => ({ default: m.AdminLogin })));
const AdminPanel = lazy(() => importAdminPanel().then((m) => ({ default: m.AdminPanel })));
const LettersScreen = lazy(() => importLetters().then((m) => ({ default: m.LettersScreen })));
const WordsScreen = lazy(() => importWords().then((m) => ({ default: m.WordsScreen })));
const SentencesScreen = lazy(() => importSentences().then((m) => ({ default: m.SentencesScreen })));
const GamesScreen = lazy(() => importGames().then((m) => ({ default: m.GamesScreen })));
const MatchingGameScreen = lazy(() => importMatching().then((m) => ({ default: m.MatchingGameScreen })));
const SpellingGameScreen = lazy(() => importSpelling().then((m) => ({ default: m.SpellingGameScreen })));
const SortingGameScreen = lazy(() => importSorting().then((m) => ({ default: m.SortingGameScreen })));
const SentenceBuilderScreen = lazy(() => importBuilder().then((m) => ({ default: m.SentenceBuilderScreen })));
const ListenPickScreen = lazy(() => importListening().then((m) => ({ default: m.ListenPickScreen })));

// After the first paint, fetch the other screens in the background so later taps are instant (and work offline).
const preloadScreens = () => {
  [
    importGames, importLetters, importWords, importSentences, importMatching,
    importSpelling, importSorting, importBuilder, importListening,
  ].forEach((load) => {
    load().catch(() => {});
  });
};

const AdminLoading = () => (
  <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground font-bold">
    Loading…
  </div>
);

const Index = () => {
  const [currentScreen, setCurrentScreen] = useState<Screen>("home");
  const [showHebrew, setShowHebrew] = useState(true);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  
  // Secret admin access: triple-tap detection
  const tapCountRef = useRef(0);
  const tapTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const id = idle ? idle(preloadScreens) : window.setTimeout(preloadScreens, 1500);
    return () => {
      if (!idle) window.clearTimeout(id);
    };
  }, []);

  // Check for existing admin session
  useEffect(() => {
    const session = localStorage.getItem("admin_session");
    if (session) {
      try {
        const { expiry } = JSON.parse(session);
        if (Date.now() < expiry) {
          setIsAdminLoggedIn(true);
        } else {
          localStorage.removeItem("admin_session");
        }
      } catch {
        localStorage.removeItem("admin_session");
      }
    }
  }, []);

  // Secret admin access: detect 5 rapid taps on version text
  const handleSecretTap = () => {
    tapCountRef.current += 1;
    
    if (tapTimeoutRef.current) {
      clearTimeout(tapTimeoutRef.current);
    }
    
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      setShowAdminLogin(true);
    } else {
      tapTimeoutRef.current = setTimeout(() => {
        tapCountRef.current = 0;
      }, 1000);
    }
  };

  const handleToggleHebrew = () => {
    setShowHebrew((prev) => !prev);
  };

  const handleAdminLogin = () => {
    setIsAdminLoggedIn(true);
    setShowAdminLogin(false);
  };

  const handleAdminLogout = () => {
    setIsAdminLoggedIn(false);
  };

  // Show admin screens
  if (showAdminLogin && !isAdminLoggedIn) {
    return (
      <Suspense fallback={<AdminLoading />}>
        <AdminLogin
          onLogin={handleAdminLogin}
          onBack={() => setShowAdminLogin(false)}
        />
      </Suspense>
    );
  }

  if (isAdminLoggedIn) {
    return (
      <Suspense fallback={<AdminLoading />}>
        <AdminPanel
          onLogout={handleAdminLogout}
          onBack={() => setIsAdminLoggedIn(false)}
        />
      </Suspense>
    );
  }

  const renderScreen = () => {
    switch (currentScreen) {
      case "home":
        return <HomeScreen onNavigate={setCurrentScreen} onSecretTap={handleSecretTap} />;
      case "letters":
        return (
          <LettersScreen
            showHebrew={showHebrew}
            onToggleHebrew={handleToggleHebrew}
          />
        );
      case "words":
        return (
          <WordsScreen
            showHebrew={showHebrew}
            onToggleHebrew={handleToggleHebrew}
          />
        );
      case "sentences":
        return (
          <SentencesScreen
            showHebrew={showHebrew}
            onToggleHebrew={handleToggleHebrew}
          />
        );
      case "matching":
        return (
          <MatchingGameScreen
            showHebrew={showHebrew}
            onToggleHebrew={handleToggleHebrew}
            onBack={() => setCurrentScreen("games")}
          />
        );
      case "spelling":
        return (
          <SpellingGameScreen
            showHebrew={showHebrew}
            onToggleHebrew={handleToggleHebrew}
            onBack={() => setCurrentScreen("games")}
          />
        );
      case "sorting":
        return (
          <SortingGameScreen
            showHebrew={showHebrew}
            onToggleHebrew={handleToggleHebrew}
            onBack={() => setCurrentScreen("games")}
          />
        );
      case "games":
        return <GamesScreen onNavigate={setCurrentScreen} />;
      case "builder":
        return <SentenceBuilderScreen showHebrew={showHebrew} onToggleHebrew={handleToggleHebrew} onBack={() => setCurrentScreen("games")} />;
      case "listening":
        return <ListenPickScreen showHebrew={showHebrew} onToggleHebrew={handleToggleHebrew} onBack={() => setCurrentScreen("games")} />;
      default:
        return <HomeScreen onNavigate={setCurrentScreen} onSecretTap={handleSecretTap} />;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Suspense fallback={<div className="min-h-screen bg-background" />}>
        {renderScreen()}
      </Suspense>
      <Navigation currentScreen={currentScreen} onNavigate={setCurrentScreen} />
    </div>
  );
};

export default Index;
