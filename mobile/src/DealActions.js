import React, { useContext, useRef } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useColorScheme,
  useWindowDimensions,
  View,
} from "react-native";
import {
  CalendarArrowUp,
  Clock3,
  Calculator,
  Tag,
  FilePenLine,
  CirclePause,
  FileX,
  History,
  HandCoins,
  SearchCheck,
  Flag,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Effects,
  Small,
  Surface,
  T,
  white,
  pink,
  dim,
  ink,
  useStore,
} from "./ui";
import { money } from "./store.mjs";

function choices(deal, totals, pending, owner) {
  const groups = [];
  if (deal.refundRequest) {
    groups.push([
      [
        "Ожидается выдача · " + money(deal.refundRequest.value),
        HandCoins,
        "Closure",
      ],
    ]);
  } else {
    const payments = [];
    if (totals.rest > 0) {
      groups.push([
        ["Перенести срок", CalendarArrowUp, "Revision", "move"],
        ["Дать отсрочку", Clock3, "Revision", "delay"],
        ["Пересчитать график", Calculator, "Revision", "count"],
      ]);
      payments.push(
        pending
          ? ["Проверить ожидающий платёж", SearchCheck, "PaymentCheck"]
          : ["Изменить цену", Tag, "Settlement"],
      );
    }
    payments.push(["Исправить платёж", FilePenLine, "Receipts"]);
    groups.push(payments);
    const contract = [];
    if (owner && totals.late > 0) {
      contract.push(
        deal.stop
          ? ["Проверить отметку", Flag, "StopPayments"]
          : ["Отметить прекращение платежей", CirclePause, "StopPayments"],
      );
    }
    contract.push(["Завершить договор", FileX, "Closure"]);
    groups.push(contract);
  }
  groups.push([["Журнал рассрочки", History, "Journal"]]);
  return groups;
}

export function DealActions({ deal, totals, anchor, close, navigation }) {
  const { db, pending, pendingDeals } = useStore();
  const { width, height, fontScale } = useWindowDimensions();
  const dark = useColorScheme() === "dark";
  const foreground = dark ? white : ink;
  // Darken the warm accent over glass, especially above the black payment button.
  const destructiveColor = dark ? pink : "#8c2d18";
  const iconSize = Math.min(28, Math.round(22 * Math.max(1, fontScale)));
  const safe = useSafeAreaInsets();
  const { reduceMotion } = useContext(Effects);
  const finished = useRef(false);
  const id = deal.id;
  const waiting = pending?.dealId === id || pendingDeals?.includes(id);
  const groups = choices(deal, totals, waiting, !db.member);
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
  const menuWidth = Math.min(344, width - safe.left - safe.right - 24);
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
            <Small
              accessibilityRole="header"
              center
              b
              size={14}
              color={dark ? dim : "#59554e"}
              style={{ paddingHorizontal: 12, paddingVertical: 10 }}
            >
              {deal.name} · № {id}
            </Small>
            {groups.map((items) => (
              <View key={items[0][2]}>
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    marginHorizontal: 12,
                    marginVertical: 3,
                    backgroundColor: dark ? "#ffffff36" : "#29272030",
                  }}
                />
                {items.map(([label, Icon, screen, mode]) => {
                  const destructive =
                    screen === "Closure" && !deal.refundRequest;
                  const color = destructive ? destructiveColor : foreground;
                  return (
                    <Pressable
                      key={mode || screen}
                      accessibilityRole="button"
                      accessibilityLabel={label}
                      style={({ pressed }) => ({
                        minHeight: 48,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                        borderRadius: 18,
                        backgroundColor: pressed
                          ? dark
                            ? "#ffffff24"
                            : "#29272014"
                          : "transparent",
                      })}
                      onPress={() => finish(screen, mode)}
                    >
                      <Icon
                        accessible={false}
                        pointerEvents="none"
                        color={color}
                        size={iconSize}
                        strokeWidth={1.75}
                      />
                      <T size={16} color={color}>
                        {label}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </ScrollView>
        </Surface>
      </View>
    </Modal>
  );
}
