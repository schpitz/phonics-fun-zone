import { describe, expect, it } from "vitest";
import { pickPreferredVoice } from "@/hooks/useSpeech";

const v = (name: string, lang: string) => ({ name, lang }) as SpeechSynthesisVoice;

describe("preferred speech voice", () => {
  it("never picks a non-English voice, even if its name is on the preferred list", () => {
    expect(pickPreferredVoice([v("Samantha", "he-IL"), v("Google US English", "fr-FR")])).toBeNull();
  });
  it("prefers a named English voice, then en-US, then any English", () => {
    expect(pickPreferredVoice([v("Daniel", "en-GB"), v("Samantha", "en-US")])?.name).toBe("Samantha");
    expect(pickPreferredVoice([v("Daniel", "en-GB"), v("Alex", "en-US")])?.name).toBe("Alex");
    expect(pickPreferredVoice([v("Yuri", "ru-RU"), v("Daniel", "en-GB")])?.name).toBe("Daniel");
  });
  it("returns null with no voices", () => {
    expect(pickPreferredVoice([])).toBeNull();
  });
});
