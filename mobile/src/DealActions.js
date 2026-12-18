import React, { useContext, useRef } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Effects,
  Small,
  Surface,
  T,
  Tap,
  rust,
  ink,
  styles,
  useStore,
} from "./ui";
import { money } from "./store.mjs";

function choices(deal, totals, pending, owner) {
  const items = [];
  if (deal.refundRequest) {
    items.push([
      "Ожидается выдача · " + money(deal.refundRequest.value),
      "Closure",
    ]);
  } else {
    if (totals.rest > 0) {
      items.push(
        ["Перенести срок", "Revision", "move"],
        ["Дать отсрочку", "Revision", "delay"],
        ["Пересчитать график", "Revision", "count"],
        pending
          ? ["Проверить ожидающий платёж", "PaymentCheck"]
          : ["Изменить цену", "Settlement"],
      );
    }
    items.push(["Исправить платёж", "Receipts"]);
    if (owner && totals.late > 0) {
      items.push([
        deal.stop ? "Проверить отметку" : "Отметить прекращение платежей",
        "StopPayments",
      ]);
    }
    items.push(["Завершить договор", "Closure"]);
  }
  items.push(["Журнал рассрочки", "Journal"]);
  return items;
}

export function DealActions({ deal, totals, anchor, close, navigation }) {
  const { db, pending, pendingDeals } = useStore();
  const { width, height } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const { reduceMotion } = useContext(Effects);
  const finished = useRef(false);
  const id = deal.id;
  const waiting = pending?.dealId === id || pendingDeals?.includes(id);
  const items = choices(deal, totals, waiting, !db.member);
  function finish(screen, mode) {
    if (finished.current) return;
    finished.current = true;
    close();
    if (screen) navigation.push(screen, mode ? { id, mode } : { id });
  }
  const dismiss = () => finish();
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
  const menuWidth = Math.min(316, width - safe.left - safe.right - 24);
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
        accessibilityLabel="Закрыть меню действий"
        style={[StyleSheet.absoluteFill, { backgroundColor: "#18130c42" }]}
        onPress={dismiss}
      />
      <View
        pointerEvents="box-none"
        accessibilityViewIsModal
        onAccessibilityEscape={dismiss}
        style={{ position: "absolute", right, width: menuWidth, ...placement }}
      >
        <Surface
          interactive={false}
          style={{ borderRadius: 22, overflow: "hidden", maxHeight: "100%" }}
        >
          <ScrollView
            bounces={false}
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingVertical: 6,
            }}
          >
            <Small
              accessibilityRole="header"
              style={[styles.line, { paddingVertical: 10 }]}
            >
              {deal.name} · № {id}
            </Small>
            {items.map(([label, screen, mode], i) => (
              <Tap
                key={mode || screen}
                label={label}
                style={[
                  { paddingVertical: 10 },
                  i < items.length - 1 && styles.line,
                ]}
                onPress={() => finish(screen, mode)}
              >
                <T
                  size={16}
                  color={
                    screen === "Closure" && !deal.refundRequest ? rust : ink
                  }
                >
                  {label}
                </T>
              </Tap>
            ))}
          </ScrollView>
        </Surface>
      </View>
    </Modal>
  );
}
