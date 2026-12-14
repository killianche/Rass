import React from "react";
import {
  View,
  Text,
  ImageBackground,
  ScrollView,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { amountSize, layoutFor } from "./metrics.mjs";
import { money } from "./store.mjs";
import { palette as c, space, type } from "./design";
import { Tap } from "./store-home";

function day(iso) {
  return new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function RecordScreen({
  name,
  shop,
  plan,
  entry,
  result,
  onDone,
  onRetry,
  onCorrect,
  error,
  busy,
}) {
  const safe = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const { compact, stack } = layoutFor(width, fontScale);
  const edge = compact ? space.compact : space.edge;
  const payment = result ? result.payment : true;
  const missing = result && !result.recorded;
  const title = !result
    ? entry?.initial
      ? "Первоначальный взнос"
      : "Детали оплаты"
    : result.conflict
      ? "Проверьте данные"
      : missing
        ? "Запись пока не найдена"
        : payment
          ? "Оплата записана"
          : "Рассрочка сохранена";
  const value = result?.value ?? entry.value;
  const rows = [];
  if (entry) {
    rows.push([
      "Дата записи",
      day(entry.created) +
        (entry.created.includes("T")
          ? " · " + entry.created.slice(11, 16)
          : ""),
    ]);
    if (entry.paidOn) rows.push(["Дата оплаты", day(entry.paidOn)]);
    if (entry.correction)
      rows.push(
        ["До исправления", money(entry.correction.previous)],
        ["Причина", entry.correction.reason],
        ["Исправил", entry.editor],
      );
    if (entry.employee) rows.push(["Сотрудник", entry.employee]);
    rows.push(
      ["До оплаты", money(entry.before)],
      ["После оплаты", money(entry.after)],
    );
  } else if (plan && !payment) {
    rows.push(
      ...(plan.deposit ? [["Первоначальный взнос", money(plan.deposit)]] : []),
      ["Первый платёж", day(plan.first)],
      ["Срок", plan.months + " мес."],
      ["Остаток сейчас", money(plan.remaining)],
    );
  } else if (plan) rows.push(["Остаток сейчас", money(plan.remaining)]);
  const next = !result
    ? "Готово"
    : payment && plan
      ? "Открыть историю"
      : !missing && plan
        ? "Открыть график"
        : "К карточке клиента";
  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" />
      <View style={{ height: safe.top, backgroundColor: c.ink }} />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <ImageBackground
          source={require("./assets/metal.jpg")}
          resizeMode="stretch"
          style={[s.hero, { paddingHorizontal: edge }]}
        >
          <Text style={s.shop}>
            {shop}
            {plan ? " · № " + plan.id : ""}
          </Text>
          <Text accessibilityRole="header" style={s.title}>
            {title}
          </Text>
          <Text
            selectable
            style={[
              s.value,
              {
                fontSize: amountSize(
                  value,
                  width - 2 * edge,
                  fontScale,
                  compact ? 46 : 54,
                ),
              },
            ]}
          >
            {money(value)}
          </Text>
          <Text style={s.name}>{name}</Text>
        </ImageBackground>
        <View
          style={[
            s.sheet,
            {
              paddingHorizontal: edge,
              paddingBottom: Math.max(20, safe.bottom),
            },
          ]}
        >
          {!!result && (
            <Text style={s.note}>
              {result.conflict
                ? "Данные записи отличаются. Сверьте их с карточкой клиента."
                : missing
                  ? "Сервер пока не подтвердил запись. Проверьте ещё раз или сверьте данные с карточкой клиента перед повторным вводом."
                  : "Rass проверил запись после перезапуска. Повторно вводить её не нужно."}
            </Text>
          )}
          {!!rows.length && (
            <View style={s.group}>
              {rows.map(([label, text], i) => (
                <View
                  key={label}
                  style={[
                    s.row,
                    i > 0 && s.border,
                    (stack ||
                      text.length > 23 ||
                      (compact && text.length > 14)) &&
                      s.stacked,
                  ]}
                >
                  <Text style={s.label}>{label}</Text>
                  <Text selectable style={s.text}>
                    {text}
                  </Text>
                </View>
              ))}
            </View>
          )}
          <View style={s.actions}>
            {!!error && (
              <Text accessibilityRole="alert" style={s.error}>
                {error}
              </Text>
            )}
            {onCorrect && (
              <Tap kind="soft" onPress={onCorrect}>
                Исправить запись
              </Tap>
            )}
            {missing && !result.conflict && (
              <Tap disabled={busy} onPress={onRetry}>
                Проверить ещё раз
              </Tap>
            )}
            <Tap
              kind={missing && !result.conflict ? "soft" : "dark"}
              disabled={busy}
              onPress={onDone}
            >
              {next}
            </Tap>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.paper },
  hero: {
    backgroundColor: c.ink,
    paddingTop: 24,
    paddingBottom: space.sheet + 34,
    gap: 10,
  },
  shop: {
    color: "#d1d2d8",
    fontSize: type.label,
    textAlign: "center",
    marginBottom: 20,
  },
  title: {
    color: c.paper,
    fontSize: type.title,
    fontWeight: "600",
    letterSpacing: -0.6,
    textAlign: "center",
  },
  name: { color: "#e4e5ea", fontSize: type.body, textAlign: "center" },
  value: {
    color: c.paper,
    textAlign: "center",
    letterSpacing: -1.4,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  sheet: {
    flexGrow: 1,
    backgroundColor: c.paper,
    borderTopLeftRadius: space.sheet,
    borderTopRightRadius: space.sheet,
    marginTop: -space.sheet,
    paddingTop: 28,
    gap: 22,
  },
  note: { fontSize: type.body, color: c.ink, letterSpacing: -0.2 },
  group: {
    backgroundColor: c.canvas,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 17,
    alignItems: "center",
  },
  stacked: { flexDirection: "column", alignItems: "flex-start", gap: 6 },
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: "#d8dbe1" },
  label: { fontSize: type.label, color: c.dim },
  text: {
    fontSize: type.body,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    color: c.ink,
    flexShrink: 1,
  },
  actions: { marginTop: "auto", gap: 12, paddingTop: 10 },
  error: { fontSize: type.body, color: c.negative },
});
