import React from "react";
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Path, Circle, Rect } from "react-native-svg";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { layoutFor } from "./metrics.mjs";
import { palette as c, space } from "./design";

export const nativeGlass =
  Platform.OS === "ios" &&
  isGlassEffectAPIAvailable() &&
  isLiquidGlassAvailable();

const drawings = {
  payments: (
    <>
      <Rect x="3" y="5" width="18" height="16" rx="4" />
      <Path d="M8 3v4m8-4v4M3 10h18M8 14h2m4 0h2M8 17h2" />
    </>
  ),
  late: (
    <>
      <Circle cx="12" cy="12" r="9.2" />
      <Path d="M12 6.5V12l3.8 2.2" />
    </>
  ),
  clients: (
    <>
      <Circle cx="9" cy="8" r="3.5" />
      <Path d="M2.4 20c.3-3.9 2.7-5.9 6.6-5.9s6.2 2 6.6 5.9M15 4.8a3.5 3.5 0 0 1 0 6.5m2 3.1c2.9.4 4.3 2.3 4.6 5.6" />
    </>
  ),
  search: (
    <>
      <Circle cx="10.5" cy="10.5" r="7.2" />
      <Path d="m16 16 5 5" />
    </>
  ),
  eye: (
    <>
      <Path d="M1.8 12s3.6-7 10.2-7 10.2 7 10.2 7-3.6 7-10.2 7S1.8 12 1.8 12Z" />
      <Circle cx="12" cy="12" r="3" />
    </>
  ),
  hide: (
    <Path d="M3 3l18 18M2 12s3.4-6.8 10-6.8S22 12 22 12s-3.5 6.8-10 6.8S2 12 2 12Z" />
  ),
  more: (
    <>
      {[5, 12, 19].map((cx) => (
        <Circle key={cx} cx={cx} cy={12} r={1} />
      ))}
    </>
  ),
  back: <Path d="M20 12H4m7-7-7 7 7 7" />,
};
export function Icon({ name, color = c.ink }) {
  const { width, fontScale } = useWindowDimensions();
  const { iconSize } = layoutFor(width, fontScale);
  return (
    <Svg
      accessible={false}
      width={iconSize}
      height={iconSize}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {drawings[name]}
    </Svg>
  );
}
export function Surface({ children, style, dark = false, interactive = false }) {
  if (nativeGlass)
    return (
      <GlassView
        colorScheme={dark ? "dark" : "light"}
        glassEffectStyle="regular"
        isInteractive={interactive}
        style={style}
      >
        {children}
      </GlassView>
    );
  return <View style={[style, dark ? s.dark : s.light]}>{children}</View>;
}
export function IconButton({
  name,
  label,
  onPress,
  disabled,
  dark = true,
  large = false,
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [pressed && s.down, disabled && !nativeGlass && s.disabled]}
    >
      <Surface interactive dark={dark} style={[s.round, large && s.large]}>
        <Icon name={name} color={dark ? c.paper : c.ink} />
      </Surface>
    </Pressable>
  );
}
const s = StyleSheet.create({
  round: {
    width: space.touch,
    height: space.touch,
    borderRadius: space.touch / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  large: { width: 58, height: 58, borderRadius: 29 },
  down: { transform: [{ scale: 0.96 }] },
  disabled: { opacity: 0.6 },
  light: { backgroundColor: c.paper, boxShadow: "0 2px 9px #11121615" },
  dark: {
    backgroundColor: "#ffffff22",
    borderColor: "#ffffff4d",
    borderWidth: 1,
  },
});
