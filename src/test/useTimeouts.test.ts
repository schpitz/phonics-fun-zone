import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useTimeouts } from "@/hooks/useTimeouts";

describe("useTimeouts", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("runs a callback after its delay", () => {
    const { result } = renderHook(() => useTimeouts());
    const fn = vi.fn();
    result.current.set(fn, 500);
    vi.advanceTimersByTime(499);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("clear() cancels one timer and leaves the others", () => {
    const { result } = renderHook(() => useTimeouts());
    const a = vi.fn();
    const b = vi.fn();
    const id = result.current.set(a, 100);
    result.current.set(b, 100);
    result.current.clear(id);
    vi.advanceTimersByTime(100);
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });

  it("does not fire callbacks after clearAll()", () => {
    const { result } = renderHook(() => useTimeouts());
    const a = vi.fn();
    const b = vi.fn();
    result.current.set(a, 100);
    result.current.set(b, 2000);
    result.current.clearAll();
    vi.advanceTimersByTime(5000);
    expect(a).not.toHaveBeenCalled();
    expect(b).not.toHaveBeenCalled();
  });

  it("still works for timers set after clearAll()", () => {
    const { result } = renderHook(() => useTimeouts());
    const fn = vi.fn();
    result.current.clearAll();
    result.current.set(fn, 100);
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("does not fire callbacks after unmount", () => {
    const { result, unmount } = renderHook(() => useTimeouts());
    const fn = vi.fn();
    result.current.set(fn, 1000);
    unmount();
    vi.advanceTimersByTime(5000);
    expect(fn).not.toHaveBeenCalled();
  });

  it("returns the same object on every render", () => {
    const { result, rerender } = renderHook(() => useTimeouts());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
