import { api } from "./api";

export type ThemePreference = "system" | "light" | "dark";

const storageKey = "folio-theme";

export function getThemePreference(): ThemePreference {
  const stored = localStorage.getItem(storageKey);
  return stored === "light" || stored === "dark" ? stored : "system";
}

export function applyTheme(theme: ThemePreference) {
  document.documentElement.dataset.theme = theme;
}

export async function loadThemePreference() {
  const { theme } = await api<{ theme: ThemePreference }>("/me/preferences/theme");
  localStorage.setItem(storageKey, theme);
  applyTheme(theme);
}

export async function saveThemePreference(theme: ThemePreference) {
  await api("/me/preferences/theme", "PUT", { theme });
  localStorage.setItem(storageKey, theme);
  applyTheme(theme);
}

applyTheme(getThemePreference());
