import React, { useRef } from "react";
import {
  Pressable,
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
import { AnchoredMenu } from "./AnchoredMenu";
import { Small, T, white, pink, dim, ink, useStore } from "./ui";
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
  const { fontScale } = useWindowDimensions();
  const dark = useColorScheme() === "dark";
  const foreground = dark ? white : ink;
  // Darken the warm accent over glass, especially above the black payment button.
  const destructiveColor = dark ? pink : "#8c2d18";
  const iconSize = Math.min(28, Math.round(22 * Math.max(1, fontScale)));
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
  return (
    <AnchoredMenu
      anchor={anchor}
      dark={dark}
      dismiss={dismiss}
      dismissLabel="Закрыть меню действий"
    >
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
            const destructive = screen === "Closure" && !deal.refundRequest;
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
    </AnchoredMenu>
  );
}
