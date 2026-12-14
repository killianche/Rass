import React, { useState, useEffect, useRef } from "react";
import {
  Alert,
  View,
  Text,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Modal,
  ImageBackground,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  BackHandler,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette as c, space } from "./design";
import { schedule, demoPlan, createDemo, applyPayment } from "./schedule.mjs";
const fmt = (n) => n.toLocaleString("ru-RU") + " ₽";
const date = (s, year = false) =>
  s
    ? new Date(s + "T12:00:00Z").toLocaleDateString("ru-RU", {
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
function T({ children, size = 16, b = false, color = c.ink, center = false }) {
  return (
    <Text
      style={{
        fontSize: size,
        fontWeight: b ? "600" : "400",
        color,
        textAlign: center ? "center" : "auto",
        fontVariant: ["tabular-nums"],
        letterSpacing: -size * 0.025,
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
      onPress={onPress}
      style={({ pressed }) => [
        s.action,
        {
          backgroundColor: dark ? c.ink : c.secondary,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <T b center size={17} color={dark ? c.paper : c.ink}>
        {children}
      </T>
    </Pressable>
  );
}
function Receipt({ p, name, onClose, onPay }) {
  const [value, set] = useState(String(p.late || p.due)),
    [replace, R] = useState(true),
    [busy, B] = useState(false);
  const key = useRef(Date.now() + "-" + Math.random()),
    lock = useRef(false);
  const n = Number(value),
    ok = n > 0 && n <= p.remaining && Number.isSafeInteger(n);
  const insets = useSafeAreaInsets();
  async function confirm() {
    if (!ok || lock.current) return;
    lock.current = true;
    B(true);
    try {
      await onPay(p, n, key.current);
      onClose();
    } catch (e) {
      Alert.alert("Rass", e.message);
      lock.current = false;
      B(false);
    }
  }
  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={() => !busy && onClose()}
    >
      <View style={s.overlay}>
        <View
          style={[
            s.sheet,
            { maxHeight: "94%", paddingBottom: Math.max(16, insets.bottom) },
          ]}
        >
          <ScrollView contentContainerStyle={{ gap: 15 }}>
            <View style={line}>
              <T size={23} b>
                Отметить оплату
              </T>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                style={s.nav}
                onPress={onClose}
              >
                <T size={14}>Закрыть</T>
              </Pressable>
            </View>
            <T color={c.dim}>
              {name} · {p.store} · № {p.id}
            </T>
            <T center size={n > 999999 ? 32 : 46} b>
              {fmt(n)}
            </T>
            <View style={{ ...line, justifyContent: "center" }}>
              {[p.late ? "Вся просрочка" : "По графику", "Весь остаток"].map(
                (label, i) => (
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    style={s.chip}
                    key={label}
                    onPress={() => {
                      set(String(i ? p.remaining : p.late || p.due));
                      R(true);
                    }}
                  >
                    <T size={14} b>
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
                borderRadius: 20,
              }}
            >
              <View style={line}>
                <T color={c.dim}>Остаток сейчас</T>
                <T>{fmt(p.remaining)}</T>
              </View>
              <View style={line}>
                <T b>Останется</T>
                <T b color={n > p.remaining ? c.negative : c.ink}>
                  {n > p.remaining ? "Больше остатка" : fmt(p.remaining - n)}
                </T>
              </View>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {"123456789 0⌫".split("").map((k) => (
                <Pressable
                  key={k}
                  disabled={busy || k === " "}
                  accessibilityLabel={k === "⌫" ? "Удалить цифру" : k}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    width: "33.33%",
                    height: 54,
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
            <T size={14} center color={c.dim}>
              Деньги уже получены вне приложения
            </T>
            <Action dark disabled={busy || !ok} onPress={confirm}>
              {busy ? "Сохранение…" : "Записать " + fmt(n)}
            </Action>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
export function Customer({
  detail: d,
  onBack,
  onPay,
  onAdd,
  onInvite,
  onMenu,
  reset,
}) {
  const [id, choose] = useState(null),
    [tab, show] = useState(0),
    [pay, open] = useState(null);
  const narrow = useWindowDimensions().width < 385,
    edge = narrow ? space.compact : space.edge;
  const safe = useSafeAreaInsets();
  const p =
    d.plans.find((x) => x.id === id) ||
    d.plans.find((x) => x.remaining) ||
    d.plans[0];
  const scroll = useRef(null);
  useEffect(() => {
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
  const rows = tab === 1 ? schedule(p) : p.payments;
  let after = p.remaining;
  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingBottom: safe.bottom + 20 }}
      >
        <ImageBackground
          source={require("./assets/metal.jpg")}
          style={{
            paddingTop: safe.top + 6,
            paddingBottom: 60,
            paddingHorizontal: edge,
          }}
        >
          <View style={line}>
            <Pressable
              accessibilityRole="button"
              style={s.nav}
              onPress={onBack}
            >
              <T color="white" size={14}>
                {reset ? "Демо" : "Назад"}
              </T>
            </Pressable>
            <View style={s.avatar}>
              <T size={20} b>
                {initials}
              </T>
            </View>
            <Pressable
              accessibilityLabel="Действия"
              accessibilityRole="button"
              style={s.nav}
              onPress={onMenu}
            >
              <T color="white" size={20}>
                •••
              </T>
            </Pressable>
          </View>
          <View style={{ gap: 5, paddingTop: 10 }}>
            <T b center size={22} color="white">
              {d.name}
            </T>
            <T center size={14} color="#c6c7cd">
              {d.phone}
            </T>
          </View>
          <View style={{ marginTop: 22, gap: 4 }}>
            <T center color="#ccced3" size={15}>
              Остаток · {p.store} · № {p.id}
            </T>
            <T
              center
              color="white"
              b
              size={p.remaining > 999999 ? 33 : narrow ? 46 : 56}
            >
              {fmt(p.remaining)}
            </T>
          </View>
          <View
            style={{
              height: 6,
              borderRadius: 6,
              backgroundColor: "#414248",
              marginTop: 18,
              marginBottom: 10,
            }}
          >
            <View
              style={{
                width: progress * 100 + "%",
                backgroundColor: "white",
                height: 6,
                borderRadius: 6,
              }}
            />
          </View>
          <View style={line}>
            <T size={14} color="#d7d7dc">
              Внесено {fmt(p.total - p.remaining)} из {fmt(p.total)}
            </T>
            <T b size={14} color="white">
              {Math.floor(progress * 1000) / 10}%
            </T>
          </View>
        </ImageBackground>
        <View
          style={[
            s.sheet,
            { marginTop: -34, paddingHorizontal: edge, gap: 18 },
          ]}
        >
          <View style={{ gap: 6 }}>
            <View style={line}>
              <T color={c.dim} size={14}>
                {p.late ? "Просрочено" : "Платёж"} · {p.store}
              </T>
              <T color={p.late ? c.negative : c.positive} size={13}>
                {p.late
                  ? "К погашению"
                  : p.remaining
                    ? "Без просрочек"
                    : "Оплачено"}
              </T>
            </View>
            <View style={line}>
              <T b size={narrow ? 20 : 23}>
                {p.late ? "С " : ""}
                {date(p.next)}
              </T>
              <T b size={narrow ? 22 : 26}>
                {fmt(p.late || p.due)}
              </T>
            </View>
          </View>
          {onPay && p.remaining > 0 && (
            <Action dark onPress={() => open(p)}>
              Отметить оплату
            </Action>
          )}
          <View style={s.tabs}>
            {tabs.map((t, i) => (
              <Pressable
                key={t}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === i }}
                style={[
                  s.tab,
                  {
                    flex: i ? 1 : 1.25,
                    backgroundColor: tab === i ? "white" : c.secondary,
                  },
                ]}
                onPress={() => show(i)}
              >
                <T center size={narrow ? 12 : 14} b={tab === i}>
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
                  style={[line, { minHeight: 54 }]}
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
                  <View
                    style={[
                      s.seal,
                      { backgroundColor: x.id === p.id ? c.ink : c.secondary },
                    ]}
                  >
                    <T color={x.id === p.id ? "white" : c.ink} b>
                      {x.store[0]}
                    </T>
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <T b>{x.store}</T>
                    <T size={13} color={x.late ? c.negative : c.dim}>
                      № {x.id} ·{" "}
                      {x.late ? "Просрочено " + fmt(x.late) : date(x.next)}
                    </T>
                  </View>
                  <T b>{fmt(x.remaining)}</T>
                </Pressable>
              ))}
              <View
                style={[
                  line,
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
              {rows.map((x, i) => {
                const subtitle =
                  tab === 1
                    ? "Взнос " + x.index + " из " + p.months
                    : "Остаток " +
                      fmt(after) +
                      (x.employee ? " · " + x.employee : "");
                if (tab === 2) after += x.value;
                return (
                  <View
                    key={i}
                    style={[
                      line,
                      {
                        borderBottomWidth: 1,
                        borderColor: c.line,
                        paddingBottom: 12,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 5 }}>
                      <T b>{date(x.date || x.created, true)}</T>
                      <T size={13} color={c.dim}>
                        {subtitle}
                      </T>
                    </View>
                    <T b>{fmt(x.value)}</T>
                  </View>
                );
              })}
            </>
          )}
        </View>
      </ScrollView>
      {pay && (
        <Receipt
          p={pay}
          name={d.name}
          onClose={() => open(null)}
          onPay={async (...args) => {
            await onPay(...args);
            show(2);
          }}
        />
      )}
    </View>
  );
}
const s = StyleSheet.create({
  action: {
    minHeight: space.action,
    padding: 12,
    borderRadius: 36,
    justifyContent: "center",
  },
  nav: {
    minHeight: 48,
    minWidth: 64,
    borderRadius: 30,
    paddingHorizontal: 10,
    backgroundColor: "#ffffff1a",
    justifyContent: "center",
    alignItems: "center",
  },
  avatar: {
    width: 58,
    height: 58,
    backgroundColor: "#d6d8dc",
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: {
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    backgroundColor: "white",
    padding: 22,
  },
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "#0008" },
  chip: {
    paddingHorizontal: 15,
    backgroundColor: c.secondary,
    borderRadius: 28,
    justifyContent: "center",
    minHeight: 48,
  },
  tabs: {
    flexDirection: "row",
    borderRadius: 32,
    padding: 4,
    backgroundColor: c.secondary,
  },
  tab: { borderRadius: 26, minHeight: 48, justifyContent: "center" },
  seal: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
});
function AddDemo({ save, close }) {
  const [sum, S] = useState("30000"),
    [months, M] = useState("6"),
    [date, D] = useState("18.01.2027");
  const field = (label, val, set, number = true) => (
    <View style={{ gap: 6 }}>
      <T color={c.dim}>{label}</T>
      <TextInput
        accessibilityLabel={label}
        value={val}
        onChangeText={set}
        keyboardType={number ? "number-pad" : "default"}
        style={{
          padding: 15,
          fontSize: 18,
          borderRadius: 15,
          color: c.ink,
          backgroundColor: c.secondary,
        }}
      />
    </View>
  );
  return (
    <Modal transparent onRequestClose={close}>
      <KeyboardAvoidingView
        style={s.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={[s.sheet, { maxHeight: "92%" }]}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 18, paddingBottom: 24 }}
          >
            <T size={24} b>
              Новая рассрочка
            </T>
            <T>Адам Аушев · Орбита · Демо</T>
            {field("Остаток после первого взноса, ₽", sum, S)}
            {field("Количество месяцев", months, M)}
            {field("Первый платёж, ДД.ММ.ГГГГ", date, D, false)}
            <Action
              dark
              onPress={() => {
                try {
                  save(Number(sum), Number(months), date);
                } catch (e) {
                  Alert.alert("Rass", e.message);
                }
              }}
            >
              Записать
            </Action>
            <Action onPress={close}>Отмена</Action>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Demo() {
  const [plans, set] = useState(() => [demoPlan()]),
    [adding, add] = useState(false),
    [version, reload] = useState(0);
  function reset(late) {
    set([demoPlan(late)]);
    reload((v) => v + 1);
  }
  function menu() {
    Alert.alert(
      "Rass · Демо",
      "Вымышленные данные на 13 декабря 2026 года. Изменения сохраняются до перезапуска.",
      [
        { text: "Обычный график", onPress: () => reset(false) },
        { text: "Две просрочки", onPress: () => reset(true) },
        { text: "Закрыть", style: "cancel" },
      ],
    );
  }
  return (
    <>
      <Customer
        key={version}
        reset={reset}
        detail={{
          name: "Адам Аушев",
          phone: "+7 900 000-00-00",
          plans,
          other: [
            {
              id: 875,
              store: "Меридиан",
              remaining: 36000,
              next: "2026-12-24",
              due: 9000,
            },
          ],
        }}
        onAdd={() => add(true)}
        onPay={(p, n) =>
          set(plans.map((x) => (x.id === p.id ? applyPayment(x, n) : x)))
        }
        onBack={menu}
        onMenu={menu}
      />
      {adding && (
        <AddDemo
          close={() => add(false)}
          save={(sum, months, date) => {
            const plan = createDemo(1042 + plans.length, sum, months, date);
            set([plan, ...plans]);
            reload((v) => v + 1);
            add(false);
          }}
        />
      )}
    </>
  );
}
