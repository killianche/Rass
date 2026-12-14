import { Text, TextInput } from "./store-type";
import {
  parseDay,
  promisedLabel,
  displayPhone,
  money as fmt,
} from "./store.mjs";
import React, { useState, useEffect, useRef } from "react";
import {
  Alert,
  View,
  Pressable,
  ScrollView,
  Modal,
  StyleSheet,
  useWindowDimensions,
  BackHandler,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { layoutFor, amountSize } from "./metrics.mjs";
import { StatusEdge, IconButton } from "./store-controls";
import {
  palette as c,
  avatarFill,
  actionColors,
  outline,
  segment,
  radius,
  space,
  type,
} from "./design";
import { RecordScreen } from "./record-screen";
import { paymentRows } from "./records.mjs";
import { schedule } from "./schedule.mjs";
const date = (s, year = false) =>
  s
    ? new Date(s.slice(0, 10) + "T12:00:00Z").toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        ...(year ? { year: "numeric" } : {}),
        timeZone: "UTC",
      })
    : "Закрыта";
const tabs = ["Рассрочки", "График", "История"];
const line = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
};
function T({
  children,
  size = type.body,
  b = false,
  color = c.ink,
  center = false,
}) {
  return (
    <Text
      style={{
        fontSize: size,
        fontWeight: b ? "600" : "400",
        color,
        textAlign: center ? "center" : "auto",
        fontVariant: ["tabular-nums"],

        flexShrink: 1,
      }}
    >
      {children}
    </Text>
  );
}
function Action({ children, onPress, dark = false, disabled = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={({ pressed }) => [
        s.action,
        {
          backgroundColor: actionColors(dark, pressed, disabled)
            .backgroundColor,
          borderWidth: dark ? 0 : 1,
          borderColor: c.line,
        },
      ]}
    >
      <T
        b
        center
        size={type.button}
        color={actionColors(dark, false, disabled).color}
      >
        {children}
      </T>
    </Pressable>
  );
}
function Receipt({ p, name, onClose, onPay, today }) {
  const [value, set] = useState(String(p.late || p.due)),
    [customDate, setDate] = useState(null),
    [dateFocused, focusDate] = useState(false),
    [replace, R] = useState(true),
    [uncertain, hold] = useState(false),
    [issue, report] = useState(""),
    [conflict, stale] = useState(false),
    [busy, B] = useState(false);
  const key = useRef(Date.now() + "-" + Math.random()),
    lock = useRef(false);
  const n = Number(value),
    paidOn = customDate === null ? null : parseDay(customDate),
    validDate = customDate === null || (paidOn && paidOn <= today),
    ok = validDate && n > 0 && n <= p.remaining && Number.isSafeInteger(n);
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const { stack } = layoutFor(width, fontScale);
  const receiptLine = stack || p.remaining >= 10000000 ? s.stack : line;
  async function confirm() {
    if (!ok || lock.current) return;
    lock.current = true;
    B(true);
    report("");
    try {
      await onPay(p, n, key.current, uncertain, paidOn);
      onClose(false);
    } catch (e) {
      report(e.message);
      hold(!!e.uncertain);
      stale(e.status === 409);
      lock.current = false;
      B(false);
    }
  }
  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={() => !busy && !uncertain && onClose()}
    >
      <View style={s.overlay}>
        <View
          style={[
            s.sheet,
            { maxHeight: "94%", paddingBottom: Math.max(16, insets.bottom) },
          ]}
        >
          <ScrollView
            automaticallyAdjustKeyboardInsets
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 12 }}
          >
            <View style={stack ? s.stack : line}>
              <T size={type.title} b>
                Отметить оплату
              </T>
              <Pressable
                accessibilityRole="button"
                disabled={busy || uncertain}
                style={[s.nav, stack && { backgroundColor: c.secondary }]}
                onPress={onClose}
              >
                <T size={type.caption}>Закрыть</T>
              </Pressable>
            </View>
            <T color={c.dim}>
              {name} · {p.store} · № {p.id}
            </T>
            <T center size={amountSize(n, width - 44, fontScale, 46)} b>
              {fmt(n)}
            </T>
            <View
              style={
                stack
                  ? s.stack
                  : { ...line, justifyContent: "center", flexWrap: "wrap" }
              }
            >
              {[p.late ? "Вся просрочка" : "По графику", "Весь остаток"].map(
                (label, i) => (
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy || uncertain}
                    style={s.chip}
                    key={label}
                    onPress={() => {
                      set(String(i ? p.remaining : p.late || p.due));
                      R(true);
                    }}
                  >
                    <T center size={type.caption} b>
                      {label}
                    </T>
                  </Pressable>
                ),
              )}
            </View>
            <View
              style={{
                backgroundColor: c.secondary,
                padding: 16,
                gap: 14,
                borderRadius: radius.card,
              }}
            >
              <View style={receiptLine}>
                <T color={c.dim}>Остаток сейчас</T>
                <T>{fmt(p.remaining)}</T>
              </View>
              <View style={receiptLine}>
                <T b>Останется</T>
                <T b color={n > p.remaining ? c.negative : c.ink}>
                  {n > p.remaining ? "Больше остатка" : fmt(p.remaining - n)}
                </T>
              </View>
            </View>
            {!!today && (
              <View style={{ gap: 6 }}>
                <Pressable
                  disabled={busy || uncertain || conflict}
                  accessibilityRole="button"
                  onPress={() => setDate(customDate === null ? "" : null)}
                  style={{ minHeight: space.touch, justifyContent: "center" }}
                >
                  <T center color={c.accent}>
                    {customDate === null
                      ? "Дата оплаты · сегодня"
                      : "Вернуть сегодняшнюю дату"}
                  </T>
                </Pressable>
                {customDate !== null && (
                  <>
                    <TextInput
                      autoFocus
                      onFocus={() => focusDate(true)}
                      onBlur={() => focusDate(false)}
                      editable={!busy && !uncertain && !conflict}
                      accessibilityLabel="Дата оплаты"
                      keyboardType="number-pad"
                      placeholder="ДД.ММ.ГГГГ"
                      placeholderTextColor={c.dim}
                      style={{
                        fontSize: type.input,
                        color: c.ink,
                        ...outline,
                        borderColor:
                          customDate?.length === 10 && !validDate
                            ? c.negative
                            : dateFocused
                              ? c.ink
                              : c.line,
                        minHeight: space.touch,
                        paddingHorizontal: 16,
                      }}
                      value={customDate}
                      onChangeText={(x) => {
                        const digits = x.replace(/[^0-9]/g, "").slice(0, 8);
                        setDate(
                          [
                            digits.slice(0, 2),
                            digits.slice(2, 4),
                            digits.slice(4),
                          ]
                            .filter(Boolean)
                            .join("."),
                        );
                      }}
                    />
                    {!validDate && (
                      <T
                        size={type.caption}
                        color={customDate.length === 10 ? c.negative : c.dim}
                      >
                        Введите дату получения денег не позднее сегодняшней
                      </T>
                    )}
                  </>
                )}
              </View>
            )}
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {"123456789 0⌫".split("").map((k) => (
                <Pressable
                  key={k}
                  disabled={busy || uncertain || conflict || k === " "}
                  accessibilityLabel={k === "⌫" ? "Удалить цифру" : k}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    width: "33.33%",
                    minHeight: 54,
                    paddingVertical: 8,
                    justifyContent: "center",
                    opacity: pressed ? 0.5 : 1,
                  })}
                  onPress={() => {
                    set(
                      k === "⌫"
                        ? value.slice(0, -1)
                        : ((replace ? "" : value) + k).slice(0, 10),
                    );
                    R(false);
                  }}
                >
                  <T center size={26}>
                    {k}
                  </T>
                </Pressable>
              ))}
            </View>
            <T size={type.caption} center color={c.dim}>
              Деньги уже получены вне приложения
            </T>
            {!!issue && (
              <Text accessibilityRole="alert" style={{ color: c.negative }}>
                {issue}
              </Text>
            )}
            <Action dark disabled={busy || !ok || conflict} onPress={confirm}>
              {busy
                ? "Сохранение…"
                : uncertain
                  ? "Проверить оплату " + fmt(n)
                  : "Записать " + fmt(n)}
            </Action>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
export function Customer({
  detail: d,
  focus,
  onBack,
  onPay,
  onAdd,
  onInvite,
  onMenu,
  today,
  onPromise,
  onCorrect,
  message,
  onRefresh,
}) {
  const [id, choose] = useState(focus?.plan),
    [tab, show] = useState(focus?.tab ?? 0),
    [receipt, viewReceipt] = useState(null),
    [pay, open] = useState(() =>
      onPay && focus?.payment
        ? d.plans.find(
            (item) => item.id === focus.plan && item.remaining > 0,
          ) || null
        : null,
    );
  const { width, fontScale } = useWindowDimensions();
  const { stack } = layoutFor(width, fontScale);
  const narrow = width < 385,
    edge = narrow ? space.compact : space.edge;
  const safe = useSafeAreaInsets();
  const p =
    d.plans.find((x) => x.id === id) ||
    d.plans.find((x) => x.remaining) ||
    d.plans[0];
  const later =
    focus?.plan === p.id && p.next && focus.date > p.next && focus.days >= 0;
  const detailLine = stack || p.remaining >= 1000000 ? s.stack : line;
  const scroll = useRef(null);
  useEffect(() => {
    if (!BackHandler?.addEventListener) return;
    const h = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack();
      return true;
    });
    return () => h.remove();
  }, [onBack]);
  const all = [...d.plans, ...d.other],
    progress = (p.total - p.remaining) / p.total;
  const initials = d.name
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
  const rows = tab === 1 ? schedule(p) : tab === 2 ? paymentRows(p) : [];
  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingBottom: safe.bottom + 20 }}
      >
        <View
          style={{
            paddingTop: safe.top + 6,
            paddingBottom: 24,
            paddingHorizontal: edge,
          }}
        >
          <View style={line}>
            <IconButton name="back" label="Назад" onPress={onBack} />
            {!stack && (
              <View style={[s.avatar, { backgroundColor: avatarFill(d.id) }]}>
                <T size={20} b>
                  {initials}
                </T>
              </View>
            )}
            <IconButton
              name="more"
              label="Действия"
              onPress={() => onMenu(p)}
            />
          </View>
          <View style={{ gap: 5, paddingTop: 10 }}>
            <T b center size={type.title} color={c.ink}>
              {d.name}
            </T>
            <T center size={type.caption} color={c.dim}>
              {displayPhone(d.phone)}
            </T>
          </View>
          <View style={{ marginTop: 22, gap: 4 }}>
            <T center color={c.dim} size={type.label}>
              Остаток · {p.store} · № {p.id}
            </T>
            <T
              center
              color={c.ink}
              b
              size={amountSize(
                p.remaining,
                width - 2 * edge,
                fontScale,
                narrow ? 46 : 54,
              )}
            >
              {fmt(p.remaining)}
            </T>
          </View>
          <View
            style={{
              height: 6,
              borderRadius: 6,
              backgroundColor: c.line,
              marginTop: 18,
              marginBottom: 10,
            }}
          >
            <View
              style={{
                width: progress * 100 + "%",
                backgroundColor: c.ink,
                height: 6,
                borderRadius: 6,
              }}
            />
          </View>
          <View style={detailLine}>
            <T size={type.caption} color={c.dim}>
              Внесено {fmt(p.total - p.remaining)} из {fmt(p.total)}
            </T>
            <T b size={type.caption} color={c.ink}>
              {Math.floor(progress * 1000) / 10}%
            </T>
          </View>
        </View>
        <View style={{ paddingHorizontal: edge, gap: 16 }}>
          <View
            style={{
              gap: 8,
              padding: 16,
              backgroundColor: c.secondary,
              borderRadius: radius.card,
            }}
          >
            <View style={detailLine}>
              <T color={c.dim} size={type.caption}>
                {p.late ? "Просрочено" : "Платёж"} · {p.store}
              </T>
              <T color={p.late ? c.negative : c.positive} size={type.caption}>
                {p.late
                  ? "К погашению"
                  : p.remaining
                    ? "Без просрочек"
                    : "Оплачено"}
              </T>
            </View>
            <View style={detailLine}>
              <T b size={narrow ? 20 : 23}>
                {p.late ? "С " : ""}
                {date(p.next)}
              </T>
              <T b size={narrow ? 22 : 26}>
                {fmt(p.late || p.due)}
              </T>
            </View>
          </View>
          {!!p.promise && (
            <T
              size={type.label}
              color={p.promise < today ? c.negative : c.accent}
              b
            >
              {promisedLabel(p.promise, today)}
            </T>
          )}
          {later && (
            <T color={c.dim} size={type.caption}>
              Взнос на {date(focus.date)} — {fmt(focus.value)}. Сначала
              погашаются более ранние взносы этой рассрочки.
            </T>
          )}
          {!!message && (
            <>
              <T color={c.negative}>{message}</T>
              <Action onPress={onRefresh}>Обновить</Action>
            </>
          )}
          {onPay && p.remaining > 0 && (
            <Action dark onPress={() => open(p)}>
              Отметить оплату
            </Action>
          )}
          {onPromise && p.late > 0 && (
            <Action onPress={() => onPromise(p)}>
              {p.promise ? "Изменить обещанную дату" : "Обещанная оплата"}
            </Action>
          )}
          <View style={[s.tabs, stack && s.vertical]}>
            {tabs.map((t, i) => (
              <Pressable
                key={t}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === i }}
                style={[
                  s.tab,
                  {
                    flex: stack ? undefined : i ? 1 : 1.25,
                  },
                  tab === i && segment,
                ]}
                onPress={() => show(i)}
              >
                <T
                  center
                  size={narrow ? type.caption : type.label}
                  color={tab === i ? c.ink : c.dim}
                  b={tab === i}
                >
                  {t}
                </T>
              </Pressable>
            ))}
          </View>
          {tab === 0 ? (
            <View style={{ gap: 14 }}>
              {all.map((x) => (
                <Pressable
                  accessibilityRole="button"
                  key={x.id}
                  style={[
                    stack || x.remaining >= 10000000 ? s.stack : line,
                    { minHeight: 54 },
                  ]}
                  onPress={() => {
                    if (d.other.includes(x))
                      return Alert.alert(
                        x.store,
                        "Только просмотр · № " +
                          x.id +
                          "\nОстаток " +
                          fmt(x.remaining) +
                          "\n" +
                          date(x.next, true) +
                          " · " +
                          fmt(x.late || x.due),
                      );
                    choose(x.id);
                    show(1);
                    scroll.current?.scrollTo({ y: 0 });
                  }}
                >
                  {!stack && (
                    <View
                      style={[
                        s.seal,
                        {
                          backgroundColor: x.id === p.id ? c.ink : c.secondary,
                        },
                      ]}
                    >
                      <T color={x.id === p.id ? c.paper : c.ink} b>
                        {x.store[0]}
                      </T>
                    </View>
                  )}
                  <View
                    style={{
                      flex: stack || x.remaining >= 10000000 ? undefined : 1,
                      gap: 4,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        gap: 6,
                        alignItems: "baseline",
                        flexWrap: "wrap",
                      }}
                    >
                      <T b>{x.store}</T>
                      <T size={type.caption} color={c.dim}>
                        № {x.id}
                      </T>
                    </View>
                    <T size={type.caption} color={x.late ? c.negative : c.dim}>
                      {x.late ? "Просрочено " + fmt(x.late) : date(x.next)}
                    </T>
                  </View>
                  <T b>{fmt(x.remaining)}</T>
                </Pressable>
              ))}
              <View
                style={[
                  stack || all.some((x) => x.remaining >= 1000000)
                    ? s.stack
                    : line,
                  {
                    borderTopWidth: 1,
                    borderColor: c.line,
                    paddingVertical: 12,
                  },
                ]}
              >
                <T b>Общий остаток</T>
                <T b size={20}>
                  {fmt(all.reduce((n, x) => n + x.remaining, 0))}
                </T>
              </View>
              {onAdd && <Action onPress={onAdd}>Новая рассрочка</Action>}
              {onInvite && (
                <Action onPress={onInvite}>Привязать аккаунт клиента</Action>
              )}
            </View>
          ) : (
            <>
              <T b>
                {p.store} · № {p.id}
              </T>
              {!rows.length && (
                <T color={c.dim}>
                  {tab === 1 ? "Все платежи внесены" : "Оплат пока нет"}
                </T>
              )}
              {tab === 2 && rows.length > 0 && (
                <T size={type.caption} color={c.dim}>
                  Нажмите на оплату, чтобы увидеть детали.
                </T>
              )}
              {rows.map((x, i) => {
                const subtitle =
                  tab === 1
                    ? "Взнос " + x.index + " из " + p.months
                    : (x.correction ? "Исправлено · " : "") +
                      (x.initial ? "Первоначальный взнос · " : "") +
                      "Остаток " +
                      fmt(x.after) +
                      (x.employee ? " · " + x.employee : "");
                const Row = tab === 2 ? Pressable : View;
                const historyProps =
                  tab === 2
                    ? {
                        accessibilityRole: "button",
                        accessibilityHint: "Открыть детали оплаты",
                        onPress: () => viewReceipt({ entry: x, plan: p }),
                      }
                    : {};
                return (
                  <Row
                    {...historyProps}
                    key={x.initial ? "deposit" : (x.id ?? i)}
                    style={[
                      stack || x.value >= 1000000 ? s.stack : line,
                      {
                        minHeight: space.touch,
                        borderBottomWidth: 1,
                        borderColor: c.line,
                        paddingBottom: 12,
                      },
                    ]}
                  >
                    <View
                      style={{
                        flex: stack || x.value >= 1000000 ? undefined : 1,
                        gap: 5,
                      }}
                    >
                      <T b>
                        {date(x.date || x.paidOn || x.created, true)}
                        {!x.paidOn && x.created?.includes("T")
                          ? " · " + x.created.slice(11, 16)
                          : ""}
                      </T>
                      <T size={type.caption} color={c.dim}>
                        {subtitle}
                      </T>
                    </View>
                    <T b>{fmt(x.value)}</T>
                  </Row>
                );
              })}
            </>
          )}
        </View>
      </ScrollView>
      <StatusEdge />
      {receipt && (
        <Modal
          visible
          animationType="slide"
          onRequestClose={() => viewReceipt(null)}
        >
          <RecordScreen
            name={d.name}
            shop={receipt.plan.store}
            plan={receipt.plan}
            entry={receipt.entry}
            onCorrect={
              onCorrect && !receipt.entry.initial
                ? () => {
                    viewReceipt(null);
                    onCorrect(receipt.plan, receipt.entry);
                  }
                : undefined
            }
            onDone={() => viewReceipt(null)}
          />
        </Modal>
      )}
      {pay && (
        <Receipt
          today={today}
          p={pay}
          name={d.name}
          onClose={(refresh = true) => {
            open(null);
            if (refresh) onRefresh?.();
          }}
          onPay={async (...args) => {
            await onPay(...args);
            choose(args[0].id);
            show(2);
          }}
        />
      )}
    </View>
  );
}
const s = StyleSheet.create({
  stack: { gap: 6, alignItems: "stretch" },
  vertical: { flexDirection: "column", borderRadius: 22 },
  action: {
    minHeight: space.action,
    padding: 12,
    borderRadius: radius.control,
    justifyContent: "center",
  },
  nav: {
    minHeight: space.touch,
    minWidth: 64,
    borderRadius: 30,
    paddingHorizontal: 10,
    backgroundColor: c.soft,
    justifyContent: "center",
    alignItems: "center",
  },
  avatar: {
    width: 58,
    height: 58,

    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: {
    backgroundColor: c.paper,
    borderTopLeftRadius: space.sheet,
    borderTopRightRadius: space.sheet,
    padding: 22,
  },
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: c.scrim },
  chip: {
    paddingHorizontal: 15,
    backgroundColor: c.secondary,
    borderRadius: 28,
    justifyContent: "center",
    minHeight: space.touch,
  },
  tabs: {
    flexDirection: "row",
    borderRadius: 32,
    padding: 6,
    backgroundColor: c.soft,
  },
  tab: { borderRadius: 26, minHeight: space.touch, justifyContent: "center" },
  seal: {
    width: 36,
    height: 36,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
});
