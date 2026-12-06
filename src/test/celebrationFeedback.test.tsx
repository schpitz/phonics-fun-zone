import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act } from "@testing-library/react";
import { CelebrationFeedback } from "@/components/CelebrationFeedback";

describe("CelebrationFeedback", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("keeps one message and fires the latest onComplete once when the parent re-renders", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { container, rerender } = render(<CelebrationFeedback show onComplete={first} />);
    const before = container.querySelector(".font-black")?.textContent;
    expect(before).toBeTruthy();

    // Parent re-renders with a brand new inline function (as Matching/Spelling do).
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    rerender(<CelebrationFeedback show onComplete={second} />);
    expect(container.querySelector(".font-black")?.textContent).toBe(before);

    act(() => { vi.advanceTimersByTime(2000); });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".font-black")).toBeNull();
  });
});
