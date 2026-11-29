import { describe, expect, it } from "vitest";
import {
  readThemePreferenceFromRawStorage,
  resolveEffectiveTheme,
} from "@/lib/domain";

describe("theme domain helpers", () => {
  it("resolves effective theme from preference and OS preference", () => {
    expect(resolveEffectiveTheme("light", true)).toBe("light");
    expect(resolveEffectiveTheme("light", false)).toBe("light");
    expect(resolveEffectiveTheme("dark", false)).toBe("dark");
    expect(resolveEffectiveTheme("dark", true)).toBe("dark");
    expect(resolveEffectiveTheme("system", true)).toBe("dark");
    expect(resolveEffectiveTheme("system", false)).toBe("light");
  });

  it("safely parses theme preference from raw storage and falls back to system on errors", () => {
    expect(readThemePreferenceFromRawStorage(null)).toBe("system");
    expect(readThemePreferenceFromRawStorage("{corrupted")).toBe("system");
    expect(readThemePreferenceFromRawStorage("[]")).toBe("system");
    expect(
      readThemePreferenceFromRawStorage(
        JSON.stringify({ preferences: { theme: "dark" } }),
      ),
    ).toBe("dark");
    expect(
      readThemePreferenceFromRawStorage(
        JSON.stringify({ preferences: { theme: "light" } }),
      ),
    ).toBe("light");
    expect(
      readThemePreferenceFromRawStorage(
        JSON.stringify({ preferences: { theme: "invalid" } }),
      ),
    ).toBe("system");
  });
});
