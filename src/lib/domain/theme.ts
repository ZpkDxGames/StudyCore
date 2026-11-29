import type { ThemePreference } from "@/types";

export type EffectiveTheme = "light" | "dark";

export function resolveEffectiveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): EffectiveTheme {
  if (preference === "dark") {
    return "dark";
  }
  if (preference === "light") {
    return "light";
  }
  return systemPrefersDark ? "dark" : "light";
}

export function readThemePreferenceFromRawStorage(
  rawPayload: string | null,
): ThemePreference {
  if (!rawPayload) {
    return "system";
  }
  try {
    const parsed: unknown = JSON.parse(rawPayload);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return "system";
    }
    const prefs = (parsed as { preferences?: unknown }).preferences;
    if (typeof prefs !== "object" || prefs === null || Array.isArray(prefs)) {
      return "system";
    }
    const theme = (prefs as { theme?: unknown }).theme;
    if (theme === "light" || theme === "dark" || theme === "system") {
      return theme;
    }
    return "system";
  } catch {
    return "system";
  }
}
