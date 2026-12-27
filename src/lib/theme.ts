export type Theme = "dark" | "light";

export const THEME_COOKIE = "theme";

/** Browser toolbar colors; keep in step with --color-background in globals.css. */
export const THEME_COLOR: Record<Theme, string> = {
  dark: "#12100e",
  light: "#f3e9da",
};

/** Dark unless the visitor chose light. */
export function parseTheme(value: string | undefined): Theme {
  return value === "light" ? "light" : "dark";
}
