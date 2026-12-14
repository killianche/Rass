import React, { useEffect, useState, useMemo, useRef } from "react";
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
  BackHandler,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette as c, space } from "./design";
import { money, date, visible, totals, agenda, arrears } from "./store.mjs";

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
function Person({ item: x, onPress, compact, stacked, disabled }) {
  const late = x.late > 0;
  const left =
    x.count === 0
      ? "Без рассрочек"
      : !x.remaining
        ? "Всё погашено"
        : late
          ? "Есть просрочка"
          : x.today
            ? "Платёж сегодня"
            : "Платёж " + date(x.next);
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
        left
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
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
const screens = [
  ["payments", "Платежи"],
  ["late", "Просрочки"],
  ["clients", "Клиенты"],
];
const periods = [
  [1, "Сегодня"],
  [7, "7 дней"],
  [30, "30 дней"],
];
const orders = [
  [false, "По сроку"],
  [true, "По сумме"],
];
function count(n, one, few, many) {
  const end = n % 10;
  return (
    n +
    " " +
    (n % 100 >= 11 && n % 100 <= 14
      ? many
      : end === 1
        ? one
        : end >= 2 && end <= 4
          ? few
          : many)
  );
}
const people = (n) => count(n, "клиент", "клиента", "клиентов");
function range(day, period) {
  if (period === 1) return date(day);
  const last = new Date(Date.parse(day) + (period - 1) * 86400000)
    .toISOString()
    .slice(0, 10);
  return (
    (day.slice(0, 7) === last.slice(0, 7)
      ? Number(day.slice(8)) + "–"
      : date(day) + " – ") + date(last)
  );
}

function DueRow({ item, late, busy, open, expand, onOpen, compact, stacked }) {
  const { person, parts, value, days } = item;
  const multiple = parts.length > 1;
  const reference = multiple
    ? count(parts.length, "рассрочка", "рассрочки", "рассрочек")
    : "№ " + parts[0].plan;
  const suffix = person.phone.slice(-4);
  const initials = person.name
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
  const age = late
    ? count(days, "день", "дня", "дней") + " · с " + date(item.date)
    : "";
  return (
    <View style={s.boundary}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[
          person.name,
          "телефон заканчивается на " + suffix,
          age,
          money(value),
          reference,
        ]
          .filter(Boolean)
          .join(", ")}
        accessibilityState={multiple ? { expanded: open } : {}}
        accessibilityHint={
          multiple
            ? open
              ? "Свернуть список"
              : "Показать рассрочки"
            : "Открыть рассрочку"
        }
        disabled={busy}
        style={({ pressed }) => [s.row, s.payment, pressed && s.pressed]}
        onPress={() => (multiple ? expand() : onOpen(person.id, parts[0]))}
      >
        {!compact && (
          <View style={s.avatar}>
            <Text style={s.initials}>{initials}</Text>
          </View>
        )}
        <View style={[s.row, s.flex, stacked && s.stack]}>
          <View style={[s.identity, !stacked && s.flex]}>
            <Text style={s.name}>{person.name}</Text>
            {late ? (
              <Text style={[s.sub, s.red]}>{age}</Text>
            ) : (
              <Text style={s.sub}>
                <Text style={multiple && s.link}>{reference}</Text>
                {"  ·  •• " + suffix}
              </Text>
            )}
          </View>
          <View style={[s.identity, !stacked && s.end]}>
            <Text style={s.due}>{money(value)}</Text>
            {late && (
              <Text style={[s.sub, multiple && s.link]}>{reference}</Text>
            )}
          </View>
        </View>
      </Pressable>
      {multiple && open && (
        <View style={s.parts}>
          {parts.map((part) => (
            <Pressable
              key={part.plan}
              accessibilityRole="button"
              disabled={busy}
              accessibilityLabel={
                person.name +
                ", рассрочка номер " +
                part.plan +
                ", " +
                money(part.value)
              }
              onPress={() => onOpen(person.id, part)}
              style={({ pressed }) => [
                s.row,
                s.part,
                stacked && s.stack,
                pressed && s.pressed,
              ]}
            >
              <Text style={s.partName}>
                № {part.plan}
                {late ? " · с " + date(part.date) : ""}
              </Text>
              <Text style={s.amount}>{money(part.value)}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export function StoreHome({
  shop,
  rows,
  businessDay,
  active,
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
    [screen, select] = useState("payments"),
    [period, setPeriod] = useState(7),
    [byValue, sort] = useState(false),
    [expanded, toggle] = useState(null);
  const safe = useSafeAreaInsets(),
    { width, fontScale } = useWindowDimensions();
  const compact = width < 375 || fontScale > 1.18,
    stacked = fontScale > 1.28;
  const edge = compact ? space.compact : space.edge;
  const directory = screen === "clients",
    late = screen === "late";
  const sum = useMemo(() => totals(rows), [rows]);
  const ready = !!businessDay && rows.every((r) => Array.isArray(r.events));
  const unpaid = useMemo(
    () => (ready ? arrears(rows, byValue) : []),
    [rows, byValue, ready],
  );
  const upcoming = useMemo(
    () => (ready ? agenda(rows, period) : { items: [], total: 0 }),
    [rows, period, ready],
  );
  const result = useMemo(
    () =>
      directory ? visible(rows, query, "all") : late ? unpaid : upcoming.items,
    [directory, rows, query, late, unpaid, upcoming],
  );
  const list = useRef(null),
    heroHeight = useRef(0);
  function top() {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }
  function navigate(next) {
    Keyboard.dismiss();
    toggle(null);
    if (screen === next) top();
    select(next);
  }
  useEffect(() => {
    if (!active || Platform.OS !== "android") return;
    const h = BackHandler.addEventListener("hardwareBackPress", () => {
      if (expanded) toggle(null);
      else if (directory && query) search("");
      else if (screen !== "payments") navigate("payments");
      else return false;
      return true;
    });
    return () => h.remove();
  });
  const add = shop.role !== "read" && !!shop.verified;
  const title = directory
    ? "Остаток по магазину"
    : late
      ? "Просрочено"
      : period === 1
        ? "Ожидается сегодня"
        : "Ожидается за " + period + " дней";
  const value = directory ? sum.remaining : late ? sum.late : upcoming.total;
  const caption = directory
    ? people(rows.length)
    : late
      ? people(unpaid.length)
      : ready
        ? range(businessDay, period)
        : "";
  const problem =
    error ||
    (!ready && !directory && !busy
      ? "Не удалось загрузить график магазина."
      : "");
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
      <View style={s.summary}>
        <Text style={s.caption}>{title}</Text>
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          selectable
          style={[
            s.total,
            {
              fontSize: Math.min(
                compact ? 40 : 52,
                (width - 2 * edge) / (money(value).length * 0.6),
              ),
            },
          ]}
        >
          {ready || directory ? money(value) : "—"}
        </Text>
        <Text style={s.caption}>{caption}</Text>
      </View>
    </ImageBackground>
  );
  function change(v) {
    search(v);
    list.current?.scrollToOffset({
      offset: heroHeight.current,
      animated: false,
    });
  }
  const controls = directory ? (
    <View style={{ gap: 14, paddingBottom: 8 }}>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <Text
          accessibilityRole="header"
          style={[s.title, compact && { fontSize: 21 }]}
        >
          Клиенты
          {query ? <Text style={s.counter}> {result.length}</Text> : null}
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
    </View>
  ) : (
    <View style={[s.row, s.filters, stacked && s.vertical]}>
      {(late ? orders : periods).map(([key, label]) => (
        <Tap
          key={String(key)}
          kind="tab"
          selected={late ? byValue === key : period === key}
          onPress={() => {
            toggle(null);
            if (late) sort(key);
            else setPeriod(key);
            top();
          }}
        >
          {label}
        </Tap>
      ))}
    </View>
  );
  const keyFor = (x) => (directory ? String(x.id) : x.person.id + "-" + x.date);
  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" />
      <View style={{ height: safe.top, backgroundColor: "#090a0c" }} />
      <FlatList
        key={screen}
        style={s.flex}
        ref={list}
        data={result}
        keyExtractor={keyFor}
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onRefresh={onRefresh}
        refreshing={!!busy}
        ListHeaderComponent={
          <View>
            {hero}
            <View
              style={[
                s.sheet,
                {
                  paddingHorizontal: edge,
                  paddingTop: compact ? 16 : 22,
                  paddingBottom: late ? 10 : 4,
                },
              ]}
            >
              {controls}
              {!!problem && (
                <View>
                  <Text accessibilityRole="alert" style={s.red}>
                    {problem}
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
          busy || problem ? null : (
            <View style={[s.empty, { paddingHorizontal: edge }]}>
              <Text style={s.name}>
                {!rows.length
                  ? "Пока нет клиентов"
                  : directory
                    ? "Никого не нашли"
                    : late
                      ? "Просрочек нет"
                      : period === 1
                        ? "Сегодня платежей нет"
                        : "На эти даты платежей нет"}
              </Text>
              {directory && query ? (
                <Tap kind="soft" onPress={() => change("")}>
                  Показать всех
                </Tap>
              ) : !rows.length && add && !directory ? (
                <Tap kind="dark" onPress={onAdd}>
                  Добавить клиента
                </Tap>
              ) : !rows.length && add ? (
                <Text style={s.info}>
                  Добавьте первого клиента по паспорту.
                </Text>
              ) : !directory && !late && period < 30 && rows.length > 0 ? (
                <Tap kind="soft" onPress={() => setPeriod(30)}>
                  Посмотреть 30 дней
                </Tap>
              ) : null}
            </View>
          )
        }
        renderItem={({ item, index }) => {
          if (directory)
            return (
              <View style={{ paddingHorizontal: edge }}>
                <Person
                  item={item}
                  compact={compact}
                  stacked={stacked}
                  disabled={busy}
                  onPress={() => {
                    Keyboard.dismiss();
                    onOpen(item.id);
                  }}
                />
              </View>
            );
          const key = keyFor(item);
          const showDate = !late && item.date !== result[index - 1]?.date;
          return (
            <View style={{ paddingHorizontal: edge }}>
              {showDate && (
                <View style={s.day}>
                  <Text accessibilityRole="header" style={s.dayTitle}>
                    {item.days === 0
                      ? "Сегодня"
                      : item.days === 1
                        ? "Завтра"
                        : date(item.date)}
                  </Text>
                  {item.days < 2 && (
                    <Text style={s.date}>{date(item.date)}</Text>
                  )}
                </View>
              )}
              <DueRow
                item={item}
                compact={compact}
                stacked={stacked}
                late={late}
                busy={busy}
                onOpen={onOpen}
                open={expanded === key}
                expand={() => toggle(expanded === key ? null : key)}
              />
            </View>
          );
        }}
      />
      <View
        style={[
          s.footer,
          {
            paddingBottom: Math.max(10, safe.bottom),
            paddingHorizontal: compact ? 8 : 16,
          },
        ]}
      >
        <View style={[s.row, s.nav]}>
          {screens.map(([key, name]) => {
            const selected = screen === key,
              badge = key === "late" && unpaid.length > 0;
            return (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={
                  name + (badge ? ", " + people(unpaid.length) : "")
                }
                style={({ pressed }) => [
                  s.navItem,
                  key === "late" && s.wide,
                  selected && s.chosen,
                  pressed && s.pressed,
                ]}
                onPress={() => navigate(key)}
              >
                <Text
                  style={[s.navText, compact && s.small, selected && s.white]}
                >
                  {name}
                </Text>
                {badge && (
                  <View style={[s.badge, selected && s.badgeOn]}>
                    <Text style={[s.badgeText, selected && s.white]}>
                      {unpaid.length > 99 ? "99+" : unpaid.length}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.paper },
  flex: { flex: 1 },
  summary: { paddingTop: 22, paddingBottom: 9, gap: 6, alignItems: "center" },
  boundary: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
  },
  payment: { paddingVertical: 19, minHeight: 82, gap: 13 },
  identity: { gap: 6 },
  end: { alignItems: "flex-end", maxWidth: "49%" },
  link: { textDecorationLine: "underline", color: c.ink },
  due: {
    color: c.ink,
    fontSize: 18,
    fontVariant: ["tabular-nums"],
    fontWeight: "600",
    letterSpacing: -0.6,
  },
  day: {
    paddingTop: 27,
    paddingBottom: 2,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
    alignItems: "baseline",
  },
  dayTitle: {
    fontWeight: "700",
    fontSize: 22,
    color: c.ink,
    letterSpacing: -0.75,
  },
  date: { color: c.dim, fontSize: 15, letterSpacing: -0.25 },
  parts: {
    paddingHorizontal: 16,
    borderRadius: 20,
    marginBottom: 16,
    backgroundColor: c.secondary,
  },
  part: { minHeight: 54, paddingVertical: 10 },
  partName: { fontSize: 15, color: c.ink, flexShrink: 1 },
  vertical: { flexDirection: "column", alignItems: "stretch" },
  pressed: { opacity: 0.58 },
  footer: {
    backgroundColor: c.paper,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
  },
  nav: { gap: 2 },
  navItem: {
    alignContent: "center",
    flex: 1,
    minHeight: 50,
    paddingHorizontal: 2,
    paddingVertical: 9,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },
  wide: { flex: 1.32 },
  chosen: { backgroundColor: c.ink },
  navText: {
    fontWeight: "600",
    fontSize: 15,
    letterSpacing: -0.42,
    color: c.dim,
    textAlign: "center",
    flexShrink: 1,
  },
  small: { fontSize: 13 },
  badge: {
    backgroundColor: "#FCEBE8",
    paddingHorizontal: 6,
    minWidth: 20,
    minHeight: 20,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeOn: { backgroundColor: "#ffffff2b" },
  badgeText: { color: c.negative, fontSize: 12, fontWeight: "700" },
  white: { color: c.paper },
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
  tab: { flexGrow: 1, flexBasis: 0, paddingHorizontal: 3 },
  active: { backgroundColor: "white", boxShadow: "0 1px 5px #11121618" },
  person: {
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderColor: c.line,
    gap: 12,
  },
  name: {
    fontSize: 17,
    letterSpacing: -0.45,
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
  sub: { fontSize: 14, letterSpacing: -0.18, color: c.dim },
  red: { color: c.negative },
  info: { color: c.dim, fontSize: 15, lineHeight: 21 },
  empty: { gap: 13, alignItems: "center", paddingVertical: 38 },
});
