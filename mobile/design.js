import { Platform } from "react-native";
import { metrics } from "./metrics.mjs";
import { palette as c, radius } from "./theme.mjs";

export { palette, radius, avatarFill, actionColors } from "./theme.mjs";
export const type = metrics(Platform.OS);
export const space = {
  edge: 24,
  compact: 16,
  touch: type.touch,
  action: type.action,
  sheet: 34,
};
export const outline = {
  backgroundColor: c.paper,
  borderColor: c.line,
  borderWidth: 1,
  borderRadius: radius.control,
};
export const segment = {
  backgroundColor: c.paper,
  boxShadow: c.lift,
};
