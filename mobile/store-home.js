import React, { useState, useMemo, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ImageBackground,
  FlatList,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette as c, space } from "./design";
import { money, date, visible, totals } from "./store.mjs";

const tabs = [
  ["all", "Все"],
  ["today", "Сегодня"],
  ["late", "Просрочки"],
];
export function Tap({
  children,
  onPress,
  kind = "dark",
  disabled = false,
  label,
  selected,
}) {
  return (
    <Pressable
      accessibilityRole={kind === "tab" ? "tab" : "button"}
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.tap,
        s[kind],
        selected && s.active,
        (pressed || disabled) && { opacity: 0.55 },
      ]}
    >
      <Text
        style={[
          s.button,
          ["dark", "glass", "add"].includes(kind) && { color: "white" },
          ["glass", "add", "tab", "clear"].includes(kind) && { fontSize: 14 },
          kind === "tab" && !selected && { color: c.dim },
        ]}
      >
        {children}
      </Text>
    </Pressable>
  );
}
function Person({ item: x, filter, onPress, compact, stacked, disabled }) {
  const today = filter === "today" || (!x.late && x.today > 0);
  const late = !today && x.late > 0;
  const left =
    x.count === 0
      ? "Без рассрочек"
      : !x.remaining
        ? "Всё погашено"
        : late
          ? "Просрочено с " + date(x.next)
          : today
            ? "Сегодня"
            : date(x.next);
  const right = x.remaining
    ? money(today ? x.today : late ? x.late : x.due)
    : "";
  const initials = x.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const suffix = x.phone.slice(-4);
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityLabel={
        x.name +
        ", телефон заканчивается на " +
        suffix +
        ", остаток " +
        money(x.remaining) +
        ", " +
        left +
        " " +
        right
      }
      style={({ pressed }) => [s.row, s.person, pressed && { opacity: 0.55 }]}
      onPress={onPress}
    >
      {!compact && (
        <View style={s.avatar}>
          <Text style={s.initials}>{initials}</Text>
        </View>
      )}
      <View style={{ flex: 1, gap: 7 }}>
        <View style={[s.row, stacked && s.stack]}>
          <Text numberOfLines={stacked ? undefined : 2} style={s.name}>
            {x.name}
          </Text>
          <Text style={s.amount}>{money(x.remaining)}</Text>
        </View>
        <View style={[s.row, stacked && s.stack]}>
          <Text style={s.sub}>•• {suffix}</Text>
          <Text
            style={[
              s.sub,
              { flexShrink: 1, textAlign: "right" },
              late && s.red,
            ]}
          >
            {left}
            {right ? " · " + right : ""}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
export function StoreHome({
  shop,
  rows,
  busy,
  error,
  onOpen,
  onMenu,
  onTeam,
  onAdd,
  onRefresh,
  demo,
}) {
  const [query, search] = useState(""),
    [filter, setFilter] = useState("all");
  const safe = useSafeAreaInsets(),
    { width, fontScale } = useWindowDimensions();
  const compact = width < 375 || fontScale > 1.18,
    stacked = fontScale > 1.28;
  const edge = compact ? space.compact : space.edge;
  const sum = useMemo(() => totals(rows), [rows]);
  const result = useMemo(
    () => visible(rows, query, filter),
    [rows, query, filter],
  );
  const list = useRef(null),
    heroHeight = useRef(0),
    offset = useRef(0);
  function change(text, tab = filter) {
    search(text);
    setFilter(tab);
    if (offset.current > heroHeight.current)
      list.current?.scrollToOffset({
        offset: heroHeight.current,
        animated: false,
      });
  }
  const add = shop.role !== "read" && !!shop.verified;
  const hero = (
    <ImageBackground
      onLayout={(e) => {
        heroHeight.current = e.nativeEvent.layout.height - space.sheet;
      }}
      resizeMode="stretch"
      source={require("./assets/metal.jpg")}
      style={{
        paddingTop: 3,
        paddingBottom: space.sheet + (compact ? 14 : 21),
        paddingHorizontal: edge,
      }}
    >
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <Text style={[s.shop, compact && { fontSize: 18 }]} numberOfLines={2}>
          {shop.name}
        </Text>
        {shop.role === "owner" && !demo && (
          <Tap kind="glass" onPress={onTeam} disabled={busy} label="Сотрудники">
            {compact ? "Команда" : "Сотрудники"}
          </Tap>
        )}
        <Tap kind="glass" onPress={onMenu} disabled={busy}>
          {demo ? "Демо" : "Профиль"}
        </Tap>
      </View>
      <View
        style={{
          paddingTop: compact ? 8 : 16,
          paddingBottom: compact ? 12 : 20,
          gap: 4,
        }}
      >
        <Text style={[s.caption, { textAlign: "center" }]}>
          Остаток по магазину
        </Text>
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[s.total, { fontSize: compact ? 40 : 52 }]}
        >
          {money(sum.remaining)}
        </Text>
      </View>
      <View style={s.row}>
        {["today", "late"].map((key, i) => (
          <View key={key} style={[s.metric, i === 1 && s.divider]}>
            <Text style={s.caption}>{i ? "Просрочено" : "Взносы сегодня"}</Text>
            <Text style={s.value} numberOfLines={1} adjustsFontSizeToFit>
              {money(sum[key])}
            </Text>
          </View>
        ))}
      </View>
    </ImageBackground>
  );
  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <StatusBar barStyle="light-content" />
      <View style={{ height: safe.top, backgroundColor: "#090a0c" }} />
      <FlatList
        automaticallyAdjustKeyboardInsets
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={64}
        ref={list}
        data={result}
        keyExtractor={(x) => String(x.id)}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onRefresh={onRefresh}
        refreshing={busy}
        ListHeaderComponent={
          <View>
            {hero}
            <View
              style={[
                s.sheet,
                {
                  paddingHorizontal: edge,
                  gap: compact ? 9 : 14,
                  paddingTop: compact ? 12 : 18,
                  paddingBottom: 6,
                },
              ]}
            >
              <View style={[s.row, { flexWrap: "wrap" }]}>
                <Text
                  accessibilityRole="header"
                  style={[s.title, compact && { fontSize: 21 }]}
                >
                  Клиенты <Text style={s.counter}>{result.length}</Text>
                </Text>
                {add && (
                  <Tap
                    kind="add"
                    disabled={busy}
                    onPress={onAdd}
                    label="Добавить клиента"
                  >
                    {compact ? "Добавить" : "Добавить клиента"}
                  </Tap>
                )}
              </View>
              {!shop.verified && shop.role !== "read" ? (
                <Text style={s.info}>
                  Поиск по паспорту откроется после проверки магазина.
                </Text>
              ) : null}
              <View style={[s.row, s.search]}>
                <TextInput
                  accessibilityLabel="Поиск по имени или телефону"
                  placeholder="Имя или телефон"
                  placeholderTextColor={c.dim}
                  autoCorrect={false}
                  returnKeyType="search"
                  style={s.input}
                  value={query}
                  onFocus={() =>
                    list.current?.scrollToOffset({
                      offset: heroHeight.current,
                      animated: true,
                    })
                  }
                  onChangeText={(v) => change(v)}
                />
                {query.length > 0 && (
                  <Tap kind="clear" onPress={() => change("")}>
                    Очистить
                  </Tap>
                )}
              </View>
              <View
                style={[
                  s.row,
                  s.filters,
                  stacked && { flexDirection: "column", alignItems: "stretch" },
                ]}
              >
                {tabs.map(([key, title]) => (
                  <Tap
                    key={key}
                    kind="tab"
                    selected={filter === key}
                    onPress={() => change(query, key)}
                  >
                    {title}
                  </Tap>
                ))}
              </View>
              {!!error && (
                <View>
                  <Text accessibilityRole="alert" style={s.red}>
                    {error}
                  </Text>
                  <Tap kind="clear" disabled={busy} onPress={onRefresh}>
                    Обновить
                  </Tap>
                </View>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          busy || error ? null : (
            <View style={s.empty}>
              <Text style={s.name}>
                {!rows.length
                  ? "Пока нет клиентов"
                  : query
                    ? "Никого не нашли"
                    : filter === "late"
                      ? "Просрочек нет"
                      : "Сегодня нет взносов"}
              </Text>
              {rows.length ? (
                <Tap kind="soft" onPress={() => change("", "all")}>
                  Показать всех
                </Tap>
              ) : add ? (
                <Text style={s.info}>
                  Добавьте первого клиента по паспорту.
                </Text>
              ) : null}
            </View>
          )
        }
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: edge }}>
            <Person
              item={item}
              compact={compact}
              stacked={stacked}
              filter={filter}
              disabled={busy}
              onPress={() => {
                Keyboard.dismiss();
                onOpen(item.id);
              }}
            />
          </View>
        )}
      />
      <View style={{ height: safe.bottom, backgroundColor: c.paper }} />
    </View>
  );
}
const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 9,
  },
  stack: { flexDirection: "column", alignItems: "flex-start", gap: 3 },
  tap: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 32,
  },
  button: {
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: -0.35,
    textAlign: "center",
    color: c.ink,
  },
  glass: {
    paddingHorizontal: 10,
    backgroundColor: "#ffffff1a",
    borderWidth: 1,
    borderColor: "#ffffff24",
  },
  dark: { minHeight: 57, backgroundColor: c.ink },
  add: { backgroundColor: c.ink, paddingHorizontal: 18 },
  soft: { backgroundColor: c.secondary, minHeight: 54 },
  clear: { paddingHorizontal: 8 },
  shop: {
    color: "white",
    fontWeight: "600",
    fontSize: 22,
    letterSpacing: -0.8,
    flexGrow: 1,
    flexShrink: 1,
  },
  caption: { color: "#d1d2d8", fontSize: 14, letterSpacing: -0.25 },
  total: {
    color: "white",
    fontWeight: "600",
    letterSpacing: -1.8,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  metric: { flex: 1, alignItems: "center", gap: 5 },
  divider: { borderLeftWidth: 1, borderLeftColor: "#ffffff38" },
  value: {
    fontSize: 20,
    color: "white",
    letterSpacing: -0.55,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  sheet: {
    marginTop: -space.sheet,
    backgroundColor: c.paper,
    borderTopLeftRadius: space.sheet,
    borderTopRightRadius: space.sheet,
    overflow: "hidden",
  },
  title: {
    fontSize: 25,
    color: c.ink,
    fontWeight: "700",
    letterSpacing: -0.85,
  },
  counter: { fontSize: 18, color: c.dim, fontWeight: "500" },
  search: {
    borderRadius: 17,
    backgroundColor: c.secondary,
    paddingHorizontal: 15,
    minHeight: 53,
  },
  input: {
    color: c.ink,
    fontSize: 16,
    flex: 1,
    minWidth: 0,
    paddingVertical: 14,
  },
  filters: {
    padding: 4,
    borderRadius: 32,
    backgroundColor: c.secondary,
    gap: 1,
  },
  tab: { flex: 1, paddingHorizontal: 3 },
  active: { backgroundColor: "white", boxShadow: "0 1px 5px #11121618" },
  person: {
    paddingVertical: 17,
    borderBottomWidth: 1,
    borderColor: c.line,
    gap: 12,
  },
  name: {
    fontSize: 16,
    letterSpacing: -0.38,
    color: c.ink,
    fontWeight: "600",
    flexShrink: 1,
  },
  amount: {
    fontSize: 16,
    fontWeight: "600",
    color: c.ink,
    letterSpacing: -0.38,
    fontVariant: ["tabular-nums"],
    maxWidth: "56%",
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: c.secondary,
    justifyContent: "center",
    alignItems: "center",
  },
  initials: { color: c.ink, fontWeight: "600", fontSize: 15 },
  sub: { fontSize: 13, letterSpacing: -0.18, color: c.dim },
  red: { color: c.negative },
  info: { color: c.dim, fontSize: 15, lineHeight: 21 },
  empty: { gap: 13, alignItems: "center", paddingVertical: 38 },
});
