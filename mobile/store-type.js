import React from "react";
import {
  Text as NativeText,
  TextInput as NativeInput,
  StyleSheet,
} from "react-native";

const inter = { fontFamily: "Inter" };
export function Text({ style, ...props }) {
  const { fontSize = 0, fontWeight } = StyleSheet.flatten(style) || {};
  // Cal Sans lacks Cyrillic. Keep the entire heading in one family, including ₽.
  const display = fontSize >= 20 && fontWeight === "600";
  return (
    <NativeText
      {...props}
      style={[
        inter,
        style,
        display && { letterSpacing: -Math.min(2, fontSize * 0.04) },
      ]}
    />
  );
}
export function TextInput({ style, ...props }) {
  return <NativeInput {...props} style={[inter, style]} />;
}
