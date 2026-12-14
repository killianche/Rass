import React from "react";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  StatusBar,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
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

// The scroll view owns its top padding. This overlay consumes no layout space.
export function StatusEdge() {
  const { top } = useSafeAreaInsets();
  const style = [s.edge, { height: top }];
  return (
    <>
      <StatusBar barStyle="dark-content" />
      {top > 0 &&
        (Platform.OS === "ios" ? (
          <BlurView
            pointerEvents="none"
            tint="systemChromeMaterialLight"
            intensity={90}
            style={style}
          />
        ) : (
          <View
            pointerEvents="none"
            style={[style, { backgroundColor: c.canvas }]}
          />
        ))}
    </>
  );
}

const drawings = {
  home: (
    <Path d="M3 10 12 3 21 10v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z" />
  ),
  add: (
    <>
      <Circle cx="12" cy="12" r="9.5" />
      <Path d="M8 12h8m-4-4v8" />
    </>
  ),
  plans: (
    <>
      <Rect x="4" y="2.5" width="16" height="19" rx="3" />
      <Path d="M8 8h8m-8 4h8m-8 4h4" />
    </>
  ),
  next: <Path d="m9 6 6 6-6 6" />,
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
export function Surface({ children, style, interactive = false }) {
  if (nativeGlass)
    return (
      <GlassView
        colorScheme="light"
        glassEffectStyle="regular"
        isInteractive={interactive}
        style={style}
      >
        {children}
      </GlassView>
    );
  return <View style={[style, s.light]}>{children}</View>;
}
export function IconButton({ name, label, onPress, disabled, large = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        pressed && !nativeGlass && s.down,
        disabled && !nativeGlass && s.disabled,
      ]}
    >
      <Surface interactive style={[s.round, large && s.large]}>
        <Icon name={name} />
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
  edge: { position: "absolute", top: 0, left: 0, right: 0 },
  light: {
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.line,
    boxShadow: c.lift,
  },
});
