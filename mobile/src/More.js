import React, { useState } from "react";
import { View, Alert } from "react-native";
import {
  UsersRound,
  ListChecks,
  CalendarDays,
  BookOpen,
  Box,
  SlidersHorizontal,
  UserRound,
  Settings,
  ChevronRight,
} from "lucide-react-native";
import {
  T,
  Small,
  Row,
  Hr,
  Bar,
  Heading,
  Page,
  Link,
  SearchBox,
  Tap,
  Pair,
  useStore,
  styles,
  flex,
  rust,
  ink,
  sub,
} from "./ui";
import { date, money, summary, rates, day, initial } from "./store.mjs";
const links = [
  ["Клиенты", UsersRound],
  ["Задачи", ListChecks],
  ["Календарь платежей", CalendarDays],
  ["Журнал поступлений", BookOpen],
  ["Товары", Box],
  ["Условия рассрочки", SlidersHorizontal],
  ["Сотрудники", UserRound],
  ["Настройки", Settings],
];
export function More({ navigation }) {
  const { db } = useStore();
  const count = db.deals.filter((d) => summary(d).next?.date <= day).length;
  return (
    <Page bg="#f8f5ee">
      <Bar />
      <Heading size={42}>Ещё</Heading>
      {links.map(([label, Icon], i) => (
        <View key={label}>
          {(i === 0 || i === 4) && (
            <T
              size={11}
              color={sub}
              style={{
                letterSpacing: 1.4,
                marginTop: i ? 24 : 0,
                marginBottom: 6,
              }}
            >
              {i ? "МАГАЗИН" : "РАБОТА"}
            </T>
          )}
          <Tap
            style={[styles.line, { minHeight: 59 }]}
            onPress={() =>
              i === 4
                ? navigation.push("Catalog")
                : navigation.push("Section", { i })
            }
          >
            <Row style={{ gap: 13 }}>
              <Icon size={21} strokeWidth={1.65} color={ink} />
              <T size={16} style={flex}>
                {label}
              </T>
              {i === 1 && <T color={rust}>{count}</T>}
              <ChevronRight color={sub} size={17} />
            </Row>
          </Tap>
        </View>
      ))}
    </Page>
  );
}
export function Section({ navigation, route }) {
  const { db, commit } = useStore(),
    i = route.params.i,
    [q, search] = useState("");
  const rows = db.deals
    .flatMap((d) => {
      const s = summary(d);
      if (i === 1)
        return s.next?.date <= day
          ? [{ d, date: s.next.date, value: s.due }]
          : [];
      if (i === 2)
        return s.rows
          .filter((x) => x.rest)
          .map((r) => ({ d, date: r.date, value: r.rest }));
      return [
        ...d.events.filter((x) => x.value),
        { date: d.start, value: d.deposit },
      ]
        .filter((x) => x.value)
        .map((x) => ({ ...x, d }));
    })
    .sort((a, b) => a.date.localeCompare(b.date) * (i === 3 ? -1 : 1));
  return (
    <Page>
      <Bar back="Ещё" />
      <Heading>{links[i][0]}</Heading>
      {i === 0 && (
        <>
          <SearchBox text={q} set={search} placeholder="Имя клиента" />
          {[...new Set(db.deals.map((d) => d.client))]
            .filter((n) => n.toLowerCase().includes(q.toLowerCase()))
            .map((client) => (
              <Tap
                key={client}
                onPress={() =>
                  navigation.push("Profile", { client, directory: true })
                }
                style={styles.line}
              >
                <Pair
                  label={client}
                  value={money(
                    db.deals
                      .filter((d) => d.client === client)
                      .reduce((n, d) => n + summary(d).rest, 0),
                  )}
                />
              </Tap>
            ))}
        </>
      )}
      {i >= 1 && i <= 3 && (
        <>
          {!rows.length && <Small>Пока нет записей</Small>}
          {rows.map(({ d, date: when, value }, j) => (
            <View key={j}>
              {when !== rows[j - 1]?.date && (
                <T b color={rust} style={{ marginTop: 18 }}>
                  {date(when, true)}
                </T>
              )}
              <Tap
                style={[styles.line, { paddingVertical: 12 }]}
                onPress={() => navigation.push("Deal", { id: d.id })}
              >
                <Row adapt>
                  <T b>{d.client}</T>
                  <T>{money(value)}</T>
                </Row>
                <Small>
                  {d.name} · № {d.id}
                </Small>
              </Tap>
            </View>
          ))}
        </>
      )}
      {i === 5 &&
        Object.entries(rates).map(([title, terms]) => (
          <View key={title}>
            <Heading size={24}>{title}</Heading>
            {Object.entries(terms).map(([n, v]) => (
              <Pair line key={n} label={n + " мес."} value={v + "%"} />
            ))}
          </View>
        ))}
      {i === 6 && (
        <>
          <Pair label="Текущая роль" value="Владелец" />
          <Small>В демоверсии нет других сотрудников.</Small>
        </>
      )}
      {i === 7 && (
        <>
          <T>Демонстрация · {date(day, true)}</T>
          <T style={{ marginVertical: 16 }}>
            Все записи хранятся на этом устройстве. Используйте только
            вымышленные данные.
          </T>
          <Link
            onPress={() =>
              Alert.alert(
                "Вернуть демоданные?",
                "Все ваши локальные изменения будут удалены.",
                [
                  { text: "Отмена", style: "cancel" },
                  {
                    text: "Сбросить",
                    style: "destructive",
                    onPress: () => commit(initial),
                  },
                ],
              )
            }
          >
            Сбросить демоданные
          </Link>
        </>
      )}
    </Page>
  );
}
export function Reports() {
  const { db } = useStore();
  const sums = db.deals.map(summary);
  const sum = (fn) => sums.reduce((a, x) => a + fn(x), 0);
  return (
    <Page>
      <Bar />
      <Heading size={42}>Отчёты</Heading>
      <Small>По всем договорам · {date(day, true)}</Small>
      <Heading size={24}>Остаток по договорам</Heading>
      <T b size={38}>
        {money(sum((x) => x.rest))}
      </T>
      <Hr space={18} />
      <Pair
        label="Открытые рассрочки"
        value={sums.filter((s) => s.rest).length}
        line
      />
      <Pair label="Всего получено" value={money(sum((s) => s.paid))} line />
      <Pair
        label="Просрочено"
        color={rust}
        value={money(sum((s) => s.late))}
        line
      />
      <Pair
        label="К оплате сегодня"
        value={money(sum((s) => s.rows.find((r) => r.date === day)?.rest || 0))}
        line
      />
      <Pair
        label="Получено сегодня"
        value={money(
          db.deals.reduce(
            (a, d) =>
              a +
              (d.start === day ? d.deposit : 0) +
              d.events.reduce(
                (n, e) => n + ((e.date === day && e.value) || 0),
                0,
              ),
            0,
          ),
        )}
      />
    </Page>
  );
}
