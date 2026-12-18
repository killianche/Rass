import React, { useContext } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Effects, Surface } from "./ui";

export function AnchoredMenu({
  anchor,
  dark = false,
  maxWidth = 344,
  dismiss,
  dismissLabel,
  children,
}) {
  const { width, height } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const { reduceMotion } = useContext(Effects);
  // Attach to the side with more room. A rotated window invalidates the old frame.
  const frame =
    anchor.width === width && anchor.height === height ? anchor.frame : null;
  const top = safe.top + 10;
  const bottom = safe.bottom + 10;
  const above = frame && frame.y - top >= height - bottom - frame.y - frame.h;
  const placement = !frame
    ? { top, bottom, justifyContent: "flex-end" }
    : above
      ? { top, bottom: height - frame.y + 6, justifyContent: "flex-end" }
      : { top: frame.y + frame.h + 6, bottom };
  const menuWidth = Math.min(maxWidth, width - safe.left - safe.right - 24);
  const right = Math.max(
    safe.right + 12,
    Math.min(
      width - safe.left - 12 - menuWidth,
      frame ? width - frame.x - frame.w : safe.right + 16,
    ),
  );
  return (
    <Modal
      transparent
      animationType={reduceMotion ? "none" : "fade"}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={dismiss}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dismissLabel}
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: dark ? "#00000052" : "#18130c30" },
        ]}
        onPress={dismiss}
      />
      <View
        pointerEvents="box-none"
        accessibilityViewIsModal
        onAccessibilityEscape={dismiss}
        style={{ position: "absolute", right, width: menuWidth, ...placement }}
      >
        <Surface
          dark={dark}
          interactive={false}
          style={{
            borderRadius: 28,
            borderCurve: "continuous",
            overflow: "hidden",
            maxHeight: "100%",
            boxShadow: "0 8px 28px rgba(20, 17, 12, 0.16)",
          }}
        >
          <ScrollView bounces={false} contentContainerStyle={{ padding: 6 }}>
            {children}
          </ScrollView>
        </Surface>
      </View>
    </Modal>
  );
}
