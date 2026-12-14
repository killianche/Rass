import React, { useMemo, useState } from "react";
import {
  View,
  Platform,
  Pressable,
  StyleSheet,
  ScrollView,
  FlatList,
  RefreshControl,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text, TextInput } from "./store-type";
import { StatusEdge, IconButton, Icon } from "./store-controls";
import { Tap, StoreFilter } from "./store-home";
import { date, money, totals, arrears, agenda, calendar } from "./store.mjs";
import { quote, shopDay, agreements, groupedPromises } from "./daybook.mjs";
import { palette as c, type, radius, space, outline } from "./design";
import { layoutFor, amountSize } from "./metrics.mjs";

function usePage() {
  const { width, fontScale } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const { compact, stack } = layoutFor(width, fontScale);
  const edge = compact ? space.compact : space.edge;
  return {
    width,
    fontScale,
    compact,
    stack,
    edge,
    paddingTop: 8 + (Platform.OS === "ios" ? 0 : safe.top),
  };
}
function Header({ title, masked, mask, onExit, onMenu, demo, busy }) {
  return (
    <View style={s.row}>
      {onExit ? (
        <IconButton name="back" label="Назад" onPress={onExit} />
      ) : (
        <IconButton
          name={masked ? "hide" : "eye"}
          label={masked ? "Показать суммы" : "Скрыть суммы"}
          onPress={() => mask(!masked)}
        />
      )}
      <Text accessibilityRole="header" style={s.header}>
        {title}
      </Text>
      <IconButton
        name="more"
        label={demo ? "Демо" : "Профиль"}
        disabled={busy}
        onPress={onMenu}
      />
    </View>
  );
}
function LinkRow({ title, value, onPress, late = false, stack = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.row, s.link, pressed && s.down]}
    >
      <View style={[s.flex, s.row, stack && s.stack]}>
        <Text style={s.body}>{title}</Text>
        <Text style={[s.amount, late && s.red]}>{value}</Text>
      </View>
      <Icon name="next" color={c.dim} />
    </Pressable>
  );
}
export function Dashboard(props) {
  const {
    shop,
    businessDay: today,
    rows,
    active,
    busy,
    error,
    onRefresh,
    demo,
    open,
    masked,
  } = props;
  const { width, fontScale, edge, paddingTop, compact, stack } = usePage();
  const format = masked ? () => "•••• ₽" : money;
  const summary = useMemo(() => {
    if (!today || rows.some((r) => !Array.isArray(r.events))) return null;
    const week = agenda(rows, 7);
    const due = groupedPromises(rows, today);
    return {
      total: totals(rows),
      day: shopDay(rows),
      week: calendar(today, 7, week.items),
      late: arrears(rows).length,
      due: due.length,
    };
  }, [rows, today]);
  const { total, day, week, late, due } = summary || {};
  const column = stack || day?.planned >= 1000000 || width / fontScale < 355;
  const size = amountSize(
    masked ? 0 : total?.remaining || 0,
    width - 2 * edge,
    fontScale,
    compact ? 46 : 54,
  );
  return (
    <View style={s.fill}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        scrollsToTop={active}
        showsVerticalScrollIndicator={false}
        refreshControl={
          !demo ? (
            <RefreshControl refreshing={!!busy} onRefresh={onRefresh} />
          ) : undefined
        }
        contentContainerStyle={{
          paddingHorizontal: edge,
          paddingTop,
          paddingBottom: 32,
        }}
      >
        <Header {...props} title={shop.name} />
        {!!error && (
          <Text accessibilityRole="alert" style={s.red}>
            {error}
          </Text>
        )}
        {!summary ? (
          <View style={s.section}>
            <Text style={s.body}>
              {busy
                ? "Обновляем данные…"
                : "Не удалось загрузить данные магазина"}
            </Text>
            {!busy && (
              <Tap kind="soft" onPress={onRefresh}>
                Обновить
              </Tap>
            )}
          </View>
        ) : (
          <>
            <View style={s.hero}>
              <Text style={s.caption}>Остаток долга</Text>
              <Text selectable style={[s.total, { fontSize: size }]}>
                {format(total.remaining)}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => open("late")}
                style={({ pressed }) => [s.overdue, pressed && s.down]}
              >
                <Text style={[s.caption, !!total.late && s.red]}>
                  {total.late
                    ? "Просрочено " + format(total.late)
                    : "Без просрочек"}
                </Text>
              </Pressable>
            </View>
            <View style={[s.row, stack && s.stack]}>
              <Text accessibilityRole="header" style={s.title}>
                Сегодня
              </Text>
              <Text style={s.caption}>{date(today)}</Text>
            </View>
            <View style={s.section}>
              <Pressable
                accessibilityRole="button"
                accessibilityHint="Открыть календарь на сегодня"
                onPress={() => open("payments", 1)}
                style={({ pressed }) => [s.card, pressed && s.down]}
              >
                <View style={[s.row, column && s.stack]}>
                  <Text style={s.body}>
                    {day ? "По графику" : "Осталось получить"}
                  </Text>
                  <Text style={s.large}>
                    {format(day?.planned ?? total.today)}
                  </Text>
                </View>
                {day && (
                  <>
                    {!masked && day.planned > 0 && (
                      <View style={s.track}>
                        <View
                          style={[
                            s.progress,
                            { width: (100 * day.covered) / day.planned + "%" },
                          ]}
                        />
                      </View>
                    )}
                    <View style={[s.row, column && s.stack]}>
                      <View style={s.metric}>
                        <Text style={s.caption}>Из них получено</Text>
                        <Text style={s.amount}>{format(day.covered)}</Text>
                      </View>
                      <View style={[s.metric, !column && s.end]}>
                        <Text style={s.caption}>Осталось</Text>
                        <Text style={s.amount}>{format(day.left)}</Text>
                      </View>
                    </View>
                  </>
                )}
              </Pressable>
              {day && (
                <View style={[s.row, s.received, column && s.stack]}>
                  <Text style={s.caption}>Все поступления за день</Text>
                  <Text style={s.amount}>{format(day.received)}</Text>
                </View>
              )}
            </View>
            {!rows.length && shop.role !== "read" && (
              <Tap onPress={props.onStart}>Новая рассрочка</Tap>
            )}
            <View style={[s.row, stack && s.stack]}>
              <Text accessibilityRole="header" style={s.title}>
                Календарь
              </Text>
              <Tap kind="clear" onPress={() => open("payments", 30)}>
                30 дней
              </Tap>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              scrollsToTop={false}
              contentContainerStyle={{ gap: 4, paddingVertical: 4 }}
            >
              {week.map((d, i) => {
                const dayOfWeek = new Date(
                  d.date + "T12:00:00Z",
                ).toLocaleDateString("ru-RU", {
                  weekday: "short",
                  timeZone: "UTC",
                });
                return (
                  <Pressable
                    key={d.date}
                    accessibilityRole="button"
                    accessibilityLabel={date(d.date) + ", взносов " + d.count}
                    style={({ pressed }) => [
                      s.day,
                      {
                        width: Math.max(
                          48 * fontScale,
                          (width - edge * 2 - 24) / 7,
                        ),
                      },
                      i === 0 && s.today,
                      pressed && s.down,
                    ]}
                    onPress={() => open("payments", 30, d.date)}
                  >
                    <Text style={[s.caption, i === 0 && s.white]}>
                      {dayOfWeek}
                    </Text>
                    <Text style={[s.amount, i === 0 && s.white]}>
                      {Number(d.date.slice(-2))}
                    </Text>
                    <View
                      style={[
                        s.dot,
                        d.count > 0 && {
                          backgroundColor: i === 0 ? c.paper : c.ink,
                        },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={[s.row, s.tasks, stack && s.stack]}>
              <Text accessibilityRole="header" style={s.title}>
                Дела
              </Text>
              <Tap kind="clear" onPress={() => open("payments", 7)}>
                План на 7 дней
              </Tap>
            </View>
            <View style={s.group}>
              <LinkRow
                title="Просрочки"
                value={String(late)}
                late={late > 0}
                stack={stack}
                onPress={() => open("late")}
              />
              <View style={s.divider} />
              <LinkRow
                title="Обещания на сегодня и ранее"
                value={String(due)}
                stack={stack}
                onPress={() => open("promise")}
              />
            </View>
          </>
        )}
      </ScrollView>
      <StatusEdge />
    </View>
  );
}

const filters = [
  ["all", "Все"],
  ["open", "Активные"],
  ["late", "Просрочки"],
  ["closed", "Закрытые"],
];
export function Plans(props) {
  const {
    rows,
    active,
    onOpen,
    busy,
    error,
    onRefresh,
    masked,
    demo,
    picking,
  } = props;
  const { width, fontScale, stack, edge, paddingTop } = usePage();
  const [q, search] = useState(""),
    [filter, choose] = useState("all"),
    [focused, focus] = useState(false);
  const data = useMemo(
    () => agreements(rows, q, picking ? "open" : filter),
    [rows, q, picking, filter],
  );
  const format = masked ? () => "•••• ₽" : money;
  const products = rows.some((r) => r.accounts?.some((p) => p.product));
  const missing = rows.some((r) => !Array.isArray(r.accounts));
  const sum = data.reduce((a, x) => a + x.plan.remaining, 0);
  return (
    <View style={s.fill}>
      <FlatList
        data={data}
        keyExtractor={(x) => String(x.plan.id)}
        contentInsetAdjustmentBehavior="automatic"
        scrollsToTop={active}
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: edge,
          paddingTop,
          paddingBottom: 32,
        }}
        refreshing={!!busy}
        onRefresh={demo ? undefined : onRefresh}
        ListHeaderComponent={
          <>
            <Header
              {...props}
              title={picking ? "Записать платёж" : "Рассрочки"}
            />
            <View style={s.hero}>
              <Text style={s.caption}>
                {picking ? "Выберите рассрочку" : "Остаток по списку"}
              </Text>
              {!picking && !missing && (
                <Text
                  style={[
                    s.total,
                    {
                      fontSize: amountSize(
                        masked ? 0 : sum,
                        width - 2 * edge,
                        fontScale,
                        42,
                      ),
                    },
                  ]}
                >
                  {format(sum)}
                </Text>
              )}
            </View>
            <TextInput
              accessibilityLabel="Поиск рассрочки"
              placeholder={
                products
                  ? "Клиент, товар или номер"
                  : "Клиент или номер рассрочки"
              }
              placeholderTextColor={c.dim}
              style={[s.input, focused && { borderColor: c.ink }]}
              autoCorrect={false}
              onFocus={() => focus(true)}
              onBlur={() => focus(false)}
              value={q}
              onChangeText={search}
            />
            {!picking && (
              <View style={{ marginTop: 12 }}>
                <StoreFilter
                  title="Статус"
                  options={filters}
                  value={filter}
                  change={choose}
                />
              </View>
            )}
            {!!error && (
              <Text accessibilityRole="alert" style={s.red}>
                {error}
              </Text>
            )}
            <Text style={[s.caption, { marginVertical: 12 }]}>
              Всего по выборке · {data.length}
            </Text>
          </>
        }
        ListEmptyComponent={
          <Text style={s.body}>
            {busy
              ? "Обновляем данные…"
              : missing
                ? "Для списка рассрочек нужно обновить сервер. Данные по клиентам доступны во вкладке «Клиенты»."
                : q
                  ? "Ничего не найдено"
                  : "В этом списке пока нет рассрочек"}
          </Text>
        }
        renderItem={({ item: { person, plan } }) => (
          <Pressable
            disabled={busy}
            accessibilityRole="button"
            onPress={() =>
              onOpen(person.id, { plan: plan.id, payment: !!picking })
            }
            style={({ pressed }) => [s.card, s.plan, pressed && s.down]}
          >
            <View style={[s.row, (stack || plan.remaining >= 1e6) && s.stack]}>
              <Text style={s.name}>{person.name}</Text>
              <Text style={s.amount}>{format(plan.remaining)}</Text>
            </View>
            <Text style={s.caption}>
              {[plan.product, "№ " + plan.id, plan.months + " мес."]
                .filter(Boolean)
                .join(" · ")}
            </Text>
            <Text style={[s.body, !!plan.late && s.red]}>
              {plan.late
                ? "Просрочено с " + date(plan.next) + " · " + format(plan.late)
                : plan.next
                  ? date(plan.next) + " · " + format(plan.due)
                  : "Погашено"}
            </Text>
          </Pressable>
        )}
      />
      <StatusEdge />
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: c.canvas },
  flex: { flex: 1 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  stack: { flexDirection: "column", alignItems: "flex-start", gap: 8 },
  header: {
    fontSize: type.bar,
    fontWeight: "600",
    color: c.ink,
    textAlign: "center",
    flex: 1,
  },
  hero: { alignItems: "center", gap: 6, paddingTop: 20, paddingBottom: 20 },
  total: {
    color: c.ink,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    textAlign: "center",
  },
  overdue: {
    minHeight: space.touch,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  title: {
    fontSize: type.title,
    fontWeight: "600",
    color: c.ink,
    flexShrink: 1,
  },
  caption: { color: c.dim, fontSize: type.caption, flexShrink: 1 },
  body: { color: c.body, fontSize: type.body, flexShrink: 1 },
  name: { color: c.ink, fontSize: type.body, fontWeight: "600", flexShrink: 1 },
  large: {
    color: c.ink,
    fontSize: 24,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    flexShrink: 1,
  },
  amount: {
    color: c.ink,
    fontSize: type.amount,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    flexShrink: 1,
  },
  red: { color: c.negative },
  white: { color: c.paper },
  section: { marginTop: 12, marginBottom: 16, gap: 12 },
  card: {
    backgroundColor: c.secondary,
    borderRadius: radius.card,
    padding: 16,
    gap: 16,
  },
  plan: { gap: 8, marginBottom: 12 },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: c.line,
    overflow: "hidden",
  },
  progress: { height: 5, borderRadius: 3, backgroundColor: c.ink },
  metric: { gap: 6, flexShrink: 1 },
  end: { alignItems: "flex-end" },
  received: { paddingHorizontal: 4, paddingVertical: 4 },
  day: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.soft,
    borderRadius: radius.card,
    gap: 5,
    paddingVertical: 10,
  },
  today: { backgroundColor: c.primary },
  dot: { height: 4, width: 4, borderRadius: 2 },
  tasks: { marginTop: 16 },
  group: {
    backgroundColor: c.secondary,
    borderRadius: radius.card,
    paddingHorizontal: 16,
    marginTop: 4,
  },
  link: { minHeight: 60, paddingVertical: 12 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: c.line },
  input: {
    ...outline,
    color: c.ink,
    fontSize: type.input,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  down: { opacity: 0.65 },
});

export function Estimate({ onExit, onAccept }) {
  const [price, setPrice] = useState(""),
    [deposit, setDeposit] = useState("");
  const [first, setFirst] = useState("6"),
    [second, setSecond] = useState("12");
  const [focused, focus] = useState("");
  const { edge, paddingTop } = usePage();
  const input = (name, value, change, placeholder) => (
    <View style={{ gap: 8 }}>
      <Text style={s.body}>{name}</Text>
      <TextInput
        style={[s.input, focused === name && { borderColor: c.ink }]}
        accessibilityLabel={name}
        keyboardType="number-pad"
        value={value}
        onChangeText={change}
        placeholder={placeholder}
        placeholderTextColor={c.dim}
        onFocus={() => focus(name)}
        onBlur={() => focus("")}
      />
    </View>
  );
  return (
    <View style={s.fill}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop,
          paddingHorizontal: edge,
          paddingBottom: 32,
          gap: 16,
        }}
      >
        <View style={s.row}>
          <IconButton name="back" label="Назад" onPress={onExit} />
          <Text style={s.title}>Быстрый расчёт</Text>
        </View>
        <Text style={s.caption}>
          Сравните два срока. Расчёт не создаёт рассрочку.
        </Text>
        {input("Цена продажи, ₽", price, setPrice, "35 000")}
        {input("Первый взнос, ₽", deposit, setDeposit, "0")}
        {[
          [first, setFirst],
          [second, setSecond],
        ].map(([term, change], i) => {
          const q = quote(price, deposit, term);
          return (
            <View key={i} style={s.card}>
              {input(
                i ? "Второй срок, мес." : "Первый срок, мес.",
                term,
                change,
                "1–120",
              )}
              {q ? (
                <>
                  <Text style={s.caption}>Остаток · {money(q.remaining)}</Text>
                  <Text style={s.name}>
                    {q.low === q.high
                      ? money(q.low)
                      : money(q.low) + " – " + money(q.high)}{" "}
                    в месяц
                  </Text>
                  <Tap
                    kind="soft"
                    onPress={() =>
                      onAccept({
                        total: price,
                        deposit,
                        months: String(q.months),
                      })
                    }
                  >
                    Выбрать {term} мес.
                  </Tap>
                </>
              ) : (
                !!price && (
                  <Text style={s.red}>
                    Проверьте цену, взнос и срок от 1 до 120 месяцев.
                  </Text>
                )
              )}
            </View>
          );
        })}
      </ScrollView>
      <StatusEdge />
    </View>
  );
}
