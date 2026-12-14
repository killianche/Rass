import React from "react";
import { Pressable, View, useWindowDimensions, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./store-type";
import { palette as c, radius, type, space } from "./design";
import { Icon } from "./store-controls";

export function StoreTabs({ tabs, state, onSelect, onAdd, render }) {
  const { width, fontScale } = useWindowDimensions(),
    safe = useSafeAreaInsets();
  const labels = width / fontScale >= 375;
  return (
    <View style={s.fill}>
      {tabs.map(
        ({ key }) =>
          key !== "add" && (
            <View
              key={key}
              style={state.selectedScreenKey === key ? s.fill : s.hidden}
            >
              {render(key)}
            </View>
          ),
      )}
      <View style={[s.bar, { paddingBottom: Math.max(8, safe.bottom) }]}>
        {tabs.map(({ key, title, badge }) => {
          const selected = state.selectedScreenKey === key;
          return (
            <Pressable
              key={key}
              accessibilityRole={key === "add" ? "button" : "tab"}
              accessibilityState={{ selected }}
              accessibilityLabel={
                badge ? title + ", клиентов с просрочкой " + badge : title
              }
              onPress={() => (key === "add" ? onAdd() : onSelect(key, 0))}
              style={({ pressed }) => [s.tab, pressed && s.pressed]}
            >
              <View style={[s.indicator, selected && s.chosen]}>
                <Icon name={key} color={selected ? c.ink : c.body} />
                {!!badge && (
                  <Text style={s.badge} maxFontSizeMultiplier={1.2}>
                    {badge}
                  </Text>
                )}
              </View>
              {labels && (
                <Text style={[s.label, selected && { color: c.ink }]}>
                  {title}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: c.canvas },
  hidden: { display: "none" },
  bar: {
    flexDirection: "row",
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
    backgroundColor: c.paper,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: space.touch,
    gap: 4,
  },
  indicator: {
    height: 34,
    width: 56,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  chosen: { backgroundColor: c.selected },
  pressed: { opacity: 0.65 },
  label: { fontSize: type.navigation, color: c.dim, fontWeight: "600" },
  badge: {
    position: "absolute",
    top: -3,
    right: 0,
    color: c.paper,
    backgroundColor: c.negative,
    fontSize: 11,
    minWidth: 17,
    textAlign: "center",
    borderRadius: 9,
    overflow: "hidden",
    padding: 2,
  },
});
