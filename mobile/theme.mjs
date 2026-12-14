// The content layer is opaque. Native controls own the glass material.
export const palette = Object.freeze({
  ink: "#111111",
  primary: "#111111",
  active: "#242424",
  canvas: "#ffffff",
  paper: "#ffffff",
  soft: "#f8f9fa",
  secondary: "#f5f5f5",
  line: "#e5e7eb",
  body: "#374151",
  dim: "#626976",
  accent: "#2654a5",
  positive: "#0b714e",
  negative: "#ae3628",
  selected: "#11111110",
  scrim: "#00000055",
  lift: "0 1px 2px #0000000d, 0 3px 10px #0000000a",
  avatars: ["#e3eaf9", "#fbe7d7", "#dcf1e9", "#eee6f9", "#f8e4eb"],
});
export const radius = Object.freeze({
  control: 8,
  card: 12,
  large: 16,
  pill: 999,
});
export function avatarFill(id) {
  return palette.avatars[Math.abs(Number(id) || 0) % palette.avatars.length];
}
export function actionColors(primary, pressed, disabled) {
  const c = palette;
  if (disabled) return { backgroundColor: c.line, color: c.body };
  return primary
    ? { backgroundColor: pressed ? c.active : c.primary, color: c.paper }
    : { backgroundColor: pressed ? c.secondary : c.paper, color: c.ink };
}
