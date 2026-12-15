import { groupedPromises } from "./daybook.mjs";
import { Text, TextInput } from "./store-type";
import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  View,
  Pressable,
  FlatList,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  Keyboard,
  BackHandler,
  ActionSheetIOS,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { amountSize, layoutFor } from "./metrics.mjs";
import { StatusEdge, IconButton, Surface } from "./store-controls";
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
import {
  money,
  date,
  visible,
  totals,
  agenda,
  calendar,
  arrears,
  promisedLabel,
  displayPhone,
} from "./store.mjs";

export function Tap({
  children,
  onPress,
  kind = "dark",
  disabled = false,
  label,
  selected,
  narrow,
}) {
  const primary = kind === "dark" || kind === "add";
  const button = primary || kind === "soft";
  if (kind === "glass")
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        accessibilityState={{ disabled }}
        onPress={onPress}
      >
        <Surface interactive style={[s.tap, s.glass]}>
          <Text
            style={[
              s.button,
              { color: disabled ? c.dim : c.ink, fontSize: type.label },
            ]}
          >
            {children}
          </Text>
        </Surface>
      </Pressable>
    );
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
        button
          ? {
              backgroundColor: actionColors(primary, pressed, disabled)
                .backgroundColor,
            }
          : (pressed || disabled) && s.pressed,
      ]}
    >
      <Text
        style={[
          s.button,
          button && { color: actionColors(primary, false, disabled).color },
          ["add", "tab", "clear"].includes(kind) && {
            fontSize: type.label,
          },
          narrow && { fontSize: type.caption },
          kind === "tab" && selected && { color: c.ink },
          kind === "tab" && !selected && { color: c.dim },
        ]}
      >
        {children}
      </Text>
    </Pressable>
  );
}
function Person({ item: x, onPress, compact, stacked, disabled, format }) {
  stacked ||= x.remaining >= 10000000;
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
        format(x.remaining) +
        ", " +
        left
      }
      style={({ pressed }) => [s.row, s.person, pressed && { opacity: 0.55 }]}
      onPress={onPress}
    >
      {!compact && (
        <View style={[s.avatar, { backgroundColor: avatarFill(x.id) }]}>
          <Text style={s.initials}>{initials}</Text>
        </View>
      )}
      <View style={{ flex: 1, gap: 7 }}>
        <View style={[s.row, stacked && s.stack]}>
          <Text style={s.name}>{x.name}</Text>
          <Text style={[s.amount, stacked && s.full]}>
            {format(x.remaining)}
          </Text>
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
const NativeSegments =
  Platform.OS === "ios"
    ? require("@react-native-segmented-control/segmented-control").default
    : null;

export function StoreFilter({ options, value, change, title }) {
  const { width, fontScale } = useWindowDimensions();
  const { compact, stack } = layoutFor(width, fontScale);
  const available =
    (width - 2 * (compact ? space.compact : space.edge)) /
    Math.max(1, fontScale);
  const labels = options.map(([, label]) => label);
  const selected = options.findIndex(([key]) => key === value);
  const minWidth =
    options.length * (16 + 8 * Math.max(...labels.map((l) => l.length)));
  if (NativeSegments) {
    if (available < minWidth || fontScale > 1.25) {
      return (
        <Tap
          kind="soft"
          onPress={() => {
            Keyboard.dismiss();
            ActionSheetIOS.showActionSheetWithOptions(
              {
                title,
                options: [...labels, "Отмена"],
                cancelButtonIndex: labels.length,
              },
              (i) => {
                if (options[i]) change(options[i][0]);
              },
            );
          }}
        >
          {title + " · " + labels[selected]}
        </Tap>
      );
    }
    return (
      <NativeSegments
        style={{ height: space.touch }}
        values={labels}
        selectedIndex={selected}
        onChange={({ nativeEvent }) =>
          change(options[nativeEvent.selectedSegmentIndex][0])
        }
      />
    );
  }
  const narrow = options.length > 3;
  return (
    <View
      style={[
        s.row,
        s.filters,
        (stack || available < minWidth - 24) && s.vertical,
      ]}
    >
      {options.map(([key, label]) => (
        <Tap
          key={String(key)}
          kind="tab"
          narrow={narrow}
          selected={value === key}
          onPress={() => change(key)}
        >
          {label}
        </Tap>
      ))}
    </View>
  );
}

const periods = [
  [1, "Сегодня"],
  [2, "Завтра"],
  [7, "7 дней"],
  [30, "30 дней"],
];
const orders = [
  [false, "По сроку"],
  [true, "По сумме"],
  ["promise", "Обещания"],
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

function DueRow({
  today,
  item,
  late,
  busy,
  open,
  expand,
  onOpen,
  compact,
  stacked,
  format,
}) {
  const { person, parts, value, days } = item;
  stacked ||= value >= 10000000;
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
  const promised = parts
    .map((x) => x.promise)
    .filter(Boolean)
    .sort()[0];
  const reminder = promised ? promisedLabel(promised, today) : "";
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
          reminder,
          format(value),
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
          <View style={[s.avatar, { backgroundColor: avatarFill(person.id) }]}>
            <Text style={s.initials}>{initials}</Text>
          </View>
        )}
        <View style={[s.row, s.flex, stacked && s.stack]}>
          <View style={[s.identity, !stacked && s.flex]}>
            <Text style={s.name}>{person.name}</Text>
            {late ? (
              <>
                <Text style={s.sub}>{displayPhone(person.phone)}</Text>
                <Text style={[s.sub, s.red]}>{age}</Text>
                {!!reminder && (
                  <Text style={[s.sub, promised < today ? s.red : s.link]}>
                    {reminder}
                  </Text>
                )}
              </>
            ) : (
              <Text style={s.sub}>
                <Text style={multiple && s.link}>{reference}</Text>
                {"  ·  •• " + suffix}
              </Text>
            )}
          </View>
          <View style={[s.identity, !stacked && s.end]}>
            <Text style={s.due}>{format(value)}</Text>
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
                format(part.value)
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
                {part.promise ? "\n" + promisedLabel(part.promise, today) : ""}
              </Text>
              <Text style={[s.amount, stacked && s.full]}>
                {format(part.value)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export function StoreBar({ title, leading, onMenu, demo, busy }) {
  const { width, fontScale } = useWindowDimensions();
  const { stack } = layoutFor(width, fontScale);
  const heading = (
    <Text
      accessibilityRole="header"
      style={[s.shop, stack && { marginTop: 8, flexGrow: 0 }]}
    >
      {title}
    </Text>
  );
  return (
    <>
      <View style={s.row}>
        {leading}
        {!stack && heading}
        <IconButton
          name="more"
          label={demo ? "Демо" : "Профиль"}
          onPress={onMenu}
          disabled={busy}
        />
      </View>
      {stack && heading}
    </>
  );
}

export function StoreList({
  screen,
  initialDay = null,
  initialPeriod = 7,
  initialSort = false,
  dueOnly = false,
  masked,
  mask,
  onExit,
  onChoose,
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
    [period, setPeriod] = useState(initialPeriod),
    [selectedDay, pick] = useState(initialDay),
    [byValue, sort] = useState(initialSort),
    [filter, filterBy] = useState("all"),
    [expanded, toggle] = useState(null);
  const safe = useSafeAreaInsets(),
    { width, fontScale } = useWindowDimensions();
  const { compact, stack: stacked } = layoutFor(width, fontScale);
  const [focused, setFocused] = useState(false);
  const format = masked ? () => "•••• ₽" : money;
  const edge = compact ? space.compact : space.edge;
  const directory = screen === "clients",
    late = screen === "late";

  const sum = useMemo(() => totals(rows), [rows]);
  const ready = !!businessDay && rows.every((r) => Array.isArray(r.events));
  const unpaid = useMemo(
    () => (ready ? arrears(rows, byValue) : []),
    [rows, byValue, ready],
  );
  const follow = late && byValue === "promise";
  const promised = useMemo(
    () =>
      follow && ready
        ? groupedPromises(rows, dueOnly ? businessDay : undefined)
        : [],
    [follow, ready, rows, dueOnly, businessDay],
  );
  const allDays = useMemo(
    () => (ready ? agenda(rows, period) : { items: [], total: 0 }),
    [rows, period, ready],
  );
  const days = useMemo(
    () =>
      ready && period === 30
        ? calendar(businessDay, period, allDays.items)
        : [],
    [ready, period, businessDay, allDays],
  );
  const selected =
    period === 2 && ready
      ? calendar(businessDay, 2, [])[1].date
      : days.some((x) => x.date === selectedDay)
        ? selectedDay
        : null;
  const upcoming = useMemo(
    () => (selected ? agenda(rows, period, selected) : allDays),
    [selected, period, rows, allDays],
  );
  const result = useMemo(
    () =>
      directory
        ? visible(rows, query, filter)
        : follow
          ? promised
          : late
            ? unpaid
            : upcoming.items,
    [directory, rows, query, filter, follow, promised, late, unpaid, upcoming],
  );
  const list = useRef(null),
    heroHeight = useRef(0);
  function top() {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }
  useEffect(() => {
    if (!active || Platform.OS !== "android") return;
    const h = BackHandler.addEventListener("hardwareBackPress", () => {
      if (expanded) toggle(null);
      else if (directory && query) search("");
      else if (selected && period === 30) pick(null);
      else return false;
      return true;
    });
    return () => h.remove();
  });
  const add = shop.role !== "read" && !!shop.verified;
  const title = directory
    ? "Остаток по магазину"
    : late
      ? follow
        ? dueOnly
          ? "Обещания на сегодня и ранее"
          : "Долг по обещаниям"
        : "Просрочено"
      : selected
        ? period === 2
          ? "Ожидается завтра"
          : "Ожидается за день"
        : period === 1
          ? "Ожидается сегодня"
          : "Ожидается за " + period + " дней";
  const value = directory
    ? sum.remaining
    : follow
      ? promised.reduce((n, x) => n + x.value, 0)
      : late
        ? sum.late
        : upcoming.total;
  const caption = directory
    ? people(rows.length)
    : late
      ? follow
        ? people(promised.length)
        : people(unpaid.length)
      : ready
        ? selected
          ? date(selected) + " " + selected.slice(0, 4)
          : range(businessDay, period)
        : "";
  const problem =
    error ||
    (!ready && !directory && !busy
      ? "Не удалось загрузить график магазина."
      : "");
  const hero = (
    <View
      onLayout={(e) => {
        heroHeight.current = Math.max(
          0,
          e.nativeEvent.layout.height - (Platform.OS === "ios" ? 0 : safe.top),
        );
      }}
      style={{
        paddingTop: (Platform.OS === "ios" ? 0 : safe.top) + 8,
        paddingBottom: compact ? 8 : 12,
        paddingHorizontal: edge,
      }}
    >
      <StoreBar
        title={
          screen === "payments"
            ? "Календарь"
            : late
              ? "Задачи"
              : onChoose
                ? "Выбор клиента"
                : shop.name
        }
        onMenu={onMenu}
        busy={busy}
        demo={demo}
        leading={
          onExit ? (
            <IconButton name="back" label="Назад" onPress={onExit} />
          ) : shop.role === "owner" && !demo ? (
            <IconButton
              name="clients"
              label="Сотрудники"
              onPress={onTeam}
              disabled={busy}
            />
          ) : (
            <IconButton
              name={masked ? "hide" : "eye"}
              label={masked ? "Показать суммы" : "Скрыть суммы в списках"}
              onPress={() => mask(!masked)}
            />
          )
        }
      />
      <View style={s.summary}>
        <Text style={s.caption}>{title}</Text>
        <Text
          selectable
          style={[
            s.total,
            {
              fontSize: amountSize(
                masked ? 0 : value,
                width - 2 * edge,
                fontScale,
                compact ? 46 : 54,
              ),
            },
          ]}
        >
          {ready || directory ? format(value) : "—"}
        </Text>
        <Text style={s.caption}>{caption}</Text>
      </View>
    </View>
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
          {onChoose ? "Покупатель" : "Клиенты"}
          {query ? <Text style={s.counter}> {result.length}</Text> : null}
        </Text>
        {add && !onChoose && (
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
      <View
        style={[
          s.row,
          s.search,
          focused && { borderColor: c.ink },
          stacked && query.length > 0 && s.vertical,
        ]}
      >
        <TextInput
          accessibilityLabel="Поиск по имени или телефону"
          placeholder="Имя или телефон"
          placeholderTextColor={c.dim}
          autoCorrect={false}
          returnKeyType="search"
          style={s.input}
          value={query}
          onBlur={() => setFocused(false)}
          onFocus={() => {
            setFocused(true);
            list.current?.scrollToOffset({
              offset: heroHeight.current,
              animated: true,
            });
          }}
          onChangeText={(v) => change(v)}
        />
        {query.length > 0 && (
          <Tap kind="clear" onPress={() => change("")}>
            Очистить
          </Tap>
        )}
      </View>
      <StoreFilter
        options={[
          ["all", "Все"],
          ["remaining", "С долгом"],
          ["closed", "Закрытые"],
        ]}
        title="Клиенты"
        value={filter}
        change={(key) => {
          filterBy(key);
          top();
        }}
      />
    </View>
  ) : (
    <StoreFilter
      options={late ? orders : periods}
      title={late ? "Задачи" : "Период"}
      value={late ? byValue : period}
      change={(key) => {
        toggle(null);
        if (late) sort(key);
        else {
          pick(null);
          setPeriod(key);
        }
        top();
      }}
    />
  );
  const keyFor = (x) =>
    directory
      ? String(x.id)
      : x.person.id + "-" + x.date + (follow ? "-" + x.parts[0].plan : "");
  return (
    <View style={s.root}>
      <FlatList
        key={screen}
        style={s.flex}
        ref={list}
        data={result}
        keyExtractor={keyFor}
        contentContainerStyle={{ paddingBottom: 24 }}
        scrollsToTop={active}
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onRefresh={demo ? undefined : onRefresh}
        refreshing={!!busy}
        ListHeaderComponent={
          <View>
            {hero}
            <View
              style={[
                s.sheet,
                {
                  paddingHorizontal: edge,
                  paddingTop: compact ? 8 : 12,
                  paddingBottom: late ? 10 : 4,
                },
              ]}
            >
              {onChoose && (
                <Text style={s.info}>
                  Выберите покупателя для новой рассрочки.
                </Text>
              )}
              {controls}
              {!late && !directory && !!days.length && (
                <ScrollView
                  horizontal
                  scrollsToTop={false}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, paddingVertical: 12 }}
                >
                  {days.map(({ date: iso, count: n }) => {
                    const chosen = iso === selected;
                    const month = new Date(iso + "T12:00:00Z")
                      .toLocaleDateString("ru-RU", {
                        month: "short",
                        timeZone: "UTC",
                      })
                      .replace(".", "");
                    return (
                      <Pressable
                        key={iso}
                        accessibilityRole="button"
                        accessibilityState={{ selected: chosen }}
                        accessibilityLabel={
                          date(iso) +
                          ", " +
                          count(n, "взнос", "взноса", "взносов")
                        }
                        onPress={() => {
                          pick(chosen ? null : iso);
                          toggle(null);
                          top();
                        }}
                        style={({ pressed }) => [
                          s.calendar,
                          {
                            backgroundColor: chosen ? c.primary : c.secondary,
                            opacity: pressed ? 0.65 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: type.caption,
                            color: chosen ? c.paper : c.dim,
                          }}
                        >
                          {month}
                        </Text>
                        <Text
                          style={{
                            fontSize: type.body,
                            fontWeight: "600",
                            color: chosen ? c.paper : c.ink,
                          }}
                        >
                          {Number(iso.slice(-2))}
                        </Text>
                        <View
                          style={{
                            width: 5,
                            height: 5,
                            borderRadius: 3,
                            backgroundColor: n
                              ? chosen
                                ? c.paper
                                : c.accent
                              : "transparent",
                          }}
                        />
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
              {!late && !directory && period === 30 && !!selected && (
                <Tap
                  kind="clear"
                  onPress={() => {
                    pick(null);
                    toggle(null);
                    top();
                  }}
                >
                  Показать все 30 дней
                </Tap>
              )}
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
                      ? follow
                        ? "Нет обещанных оплат"
                        : "Просрочек нет"
                      : selected
                        ? "На этот день платежей нет"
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
              <View
                style={[
                  s.card,
                  { marginHorizontal: edge },
                  index === 0 && s.first,
                  index === result.length - 1 && s.last,
                ]}
              >
                <Person
                  format={format}
                  item={item}
                  compact={compact}
                  stacked={stacked}
                  disabled={busy}
                  onPress={() => {
                    Keyboard.dismiss();
                    if (onChoose) onChoose(item.id);
                    else onOpen(item.id);
                  }}
                />
              </View>
            );
          const key = keyFor(item);
          const showDate = !late && item.date !== result[index - 1]?.date;
          const endDate =
            index === result.length - 1 ||
            (!late && item.date !== result[index + 1]?.date);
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
              <View
                style={[
                  s.card,
                  (showDate || index === 0) && s.first,
                  endDate && s.last,
                ]}
              >
                <DueRow
                  format={format}
                  item={item}
                  compact={compact}
                  stacked={stacked}
                  today={businessDay}
                  late={late}
                  busy={busy}
                  onOpen={onOpen}
                  open={expanded === key}
                  expand={() => toggle(expanded === key ? null : key)}
                />
              </View>
            </View>
          );
        }}
      />
      <StatusEdge />
    </View>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.canvas },
  card: {
    backgroundColor: c.secondary,
    paddingHorizontal: 16,
    overflow: "hidden",
  },
  first: {
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
  },
  last: {
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  full: { maxWidth: "100%" },
  flex: { flex: 1 },
  summary: { paddingTop: 24, paddingBottom: 8, gap: 8, alignItems: "center" },
  boundary: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
  },
  payment: { paddingVertical: 16, minHeight: 80, gap: 12 },
  identity: { gap: 6, maxWidth: "100%" },
  end: { alignItems: "flex-end", maxWidth: "49%" },
  link: { fontWeight: "600", color: c.accent },
  due: {
    color: c.ink,
    fontSize: type.amount,
    fontVariant: ["tabular-nums"],
    fontWeight: "600",
    letterSpacing: -0.6,
  },
  day: {
    paddingTop: 24,
    paddingBottom: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
    alignItems: "baseline",
  },
  dayTitle: {
    fontWeight: "600",
    fontSize: type.title,
    color: c.ink,
    letterSpacing: -0.75,
  },
  date: { color: c.dim, fontSize: 15, letterSpacing: -0.25 },
  parts: {
    paddingHorizontal: 16,
    borderRadius: radius.card,
    marginBottom: 16,
    backgroundColor: c.paper,
  },
  part: { minHeight: 54, paddingVertical: 10 },
  partName: { fontSize: 15, color: c.ink, flexShrink: 1 },
  vertical: {
    flexDirection: "column",
    alignItems: "stretch",
    borderRadius: radius.large,
  },
  pressed: { opacity: 0.58 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 9,
  },
  stack: { flexDirection: "column", alignItems: "stretch", gap: 6 },
  tap: {
    minHeight: space.touch,
    minWidth: space.touch,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 32,
  },
  button: {
    fontSize: type.button,
    fontWeight: "600",

    textAlign: "center",
    color: c.ink,
  },
  glass: { paddingHorizontal: 12 },
  dark: { minHeight: space.action, borderRadius: radius.control },
  add: { borderRadius: radius.control, paddingHorizontal: 16 },
  soft: { ...outline, minHeight: space.action },
  clear: { paddingHorizontal: 8 },
  shop: {
    color: c.ink,
    fontWeight: "600",
    fontSize: type.bar,
    textAlign: "center",
    letterSpacing: -0.8,
    flexGrow: 1,
    flexShrink: 1,
  },
  caption: {
    color: c.dim,
    textAlign: "center",
    fontSize: type.label,
  },
  total: {
    color: c.ink,
    fontWeight: "600",
    letterSpacing: -1.8,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  sheet: {
    backgroundColor: c.canvas,
    overflow: "hidden",
  },
  title: {
    fontSize: 25,
    color: c.ink,
    fontWeight: "600",
    letterSpacing: -0.85,
  },
  counter: { fontSize: 18, color: c.dim, fontWeight: "500" },
  search: {
    ...outline,
    paddingHorizontal: 15,
    minHeight: 53,
  },
  input: {
    color: c.ink,
    fontSize: type.input,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minHeight: space.touch,
    minWidth: 0,
    paddingVertical: 14,
  },
  calendar: {
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
    gap: 3,
    borderRadius: radius.control,
    minWidth: space.touch,
    minHeight: space.touch,
  },
  filters: {
    padding: 6,
    borderRadius: 36,
    backgroundColor: c.soft,
    gap: 1,
  },
  tab: { flexGrow: 1, flexBasis: 0, paddingHorizontal: 3 },
  active: segment,
  person: {
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderColor: c.line,
    gap: 12,
  },
  name: {
    fontSize: type.body,

    color: c.ink,
    fontWeight: "600",
    flexShrink: 1,
  },
  amount: {
    fontSize: type.amount,
    fontWeight: "600",
    color: c.ink,
    letterSpacing: -0.38,
    fontVariant: ["tabular-nums"],
    maxWidth: "56%",
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    justifyContent: "center",
    alignItems: "center",
  },
  initials: { color: c.ink, fontWeight: "600", fontSize: 13 },
  sub: { fontSize: type.caption, color: c.dim },
  red: { color: c.negative },
  info: { color: c.dim, fontSize: type.label, lineHeight: 21 },
  empty: { gap: 13, alignItems: "center", paddingVertical: 38 },
});
