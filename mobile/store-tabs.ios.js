import React from "react";
import { Tabs } from "react-native-screens";
import { palette as c } from "./design";

// UIKit owns the bar, its material, hit testing, selection and scroll insets.
export function StoreTabs({ tabs, state, onSelect, onAdd, render }) {
  function acknowledge({ nativeEvent: e }) {
    onSelect(e.selectedScreenKey, e.provenance);
  }
  return (
    <Tabs.Host
      rejectStaleNavStateUpdates
      navStateRequest={state}
      onTabSelected={acknowledge}
      onTabSelectionRejected={acknowledge}
      onTabSelectionPrevented={({ nativeEvent }) => {
        if (nativeEvent.preventedScreenKey === "add") onAdd();
      }}
      ios={{
        tabBarTintColor: c.ink,
        tabBarControllerMode: "tabBar",
        tabBarMinimizeBehavior: "automatic",
      }}
    >
      {tabs.map(({ key, title, symbol, badge }) => (
        <Tabs.Screen
          key={key}
          screenKey={key}
          title={title}
          tabBarItemAccessibilityLabel={
            badge ? title + ", клиентов с просрочкой " + badge : title
          }
          badgeValue={badge}
          preventNativeSelection={key === "add"}
          style={{ backgroundColor: c.canvas }}
          ios={{
            icon: { type: "sfSymbol", name: symbol },
            overrideScrollViewContentInsetAdjustmentBehavior: true,
          }}
        >
          {key !== "add" && render(key)}
        </Tabs.Screen>
      ))}
    </Tabs.Host>
  );
}
