import { Platform } from "react-native";
import { metrics } from "./metrics.mjs";

export const type = metrics(Platform.OS);
export const palette = {
  ink: "#111216",
  paper: "#ffffff",
  dim: "#5b606c",
  secondary: "#f1f2f4",
  canvas: "#f5f6f8",
  accent: "#2454D6",
  selected: "#edf2ff",
  positive: "#0b714e",
  negative: "#ae3628",
  line: "#e9eaed",
};
export const space = {
  edge: 24,
  compact: 16,
  touch: type.touch,
  action: type.action,
  sheet: 34,
};
