import { ReactNode } from "react";
import { BackToGamesButton } from "./BackToGamesButton";
import { HebrewToggle } from "./HebrewToggle";

interface ScreenLayoutProps {
  onBack?: () => void;
  showHebrew?: boolean;
  onToggleHebrew?: () => void;
  className?: string;
  children: ReactNode;
}

/** Shared page wrapper: gradient background, bottom padding for the nav bar, optional Back + Hebrew row. */
export const ScreenLayout = ({ onBack, showHebrew = false, onToggleHebrew, className = "px-4", children }: ScreenLayoutProps) => (
  <div className={`min-h-screen bg-gradient-to-b from-background via-background to-muted pb-28 ${className}`}>
    {(onBack || onToggleHebrew) && (
      <div className={`pt-4 flex items-center ${onBack ? "justify-between" : "justify-end"}`}>
        {onBack && <BackToGamesButton onBack={onBack} />}
        {onToggleHebrew && <HebrewToggle showHebrew={showHebrew} onToggle={onToggleHebrew} />}
      </div>
    )}
    {children}
  </div>
);
