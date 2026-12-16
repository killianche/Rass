import { workdayDemo as initial } from "./workday.mjs";
import React from "react";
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
  soft,
  Bar,
  Heading,
  Page,
  Link,
  Tap,
  Pair,
  useStore,
  styles,
  flex,
  rust,
  ink,
  sub,
} from "./ui";
import { Tools } from "./WorkdayScreens";
import { tasks } from "./workday.mjs";
import { date, rates, day } from "./store.mjs";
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
  const { db } = useStore(),
    count = tasks(db).count;
  const groups = [
    [
      "РАБОЧИЙ ДЕНЬ",
      [
        ["Задачи", "Звонки и обещания", ListChecks, "Tasks", { back: "Ещё" }],
        [
          "Календарь",
          "План и поступления",
          CalendarDays,
          "Calendar",
          { back: "Ещё" },
        ],
        [
          "Клиенты",
          "Контакты и покупки",
          UsersRound,
          "Clients",
          { more: true },
        ],
        ["Поступления", "Записи за период", BookOpen, "Ledger", { more: true }],
      ],
    ],
    [
      "ПРОДАЖИ",
      [
        [
          "Новая рассрочка",
          "Выбрать покупателя",
          Box,
          "Clients",
          { pick: true },
        ],
        ["Каталог", "Товары и услуги", Box, "Catalog"],
      ],
    ],
    [
      "МАГАЗИН",
      [5, 6, 7].map((i) => [links[i][0], null, links[i][1], "Section", { i }]),
    ],
  ];
  return (
    <Page>
      <Bar>
        <Small>{date(day)} · Вт</Small>
      </Bar>
      <Row>
        <Heading size={40}>Ещё</Heading>
        <Tools navigation={navigation} />
      </Row>
      {groups.map(([title, rows]) => (
        <View key={title}>
          <Small style={{ marginTop: 20, marginBottom: 6 }}>{title}</Small>
          {rows.map(([label, subtitle, Icon, target, params]) => (
            <Tap
              key={label}
              style={[styles.line, { paddingVertical: 13 }]}
              onPress={() => navigation.push(target, params)}
            >
              <Row>
                <View
                  style={[
                    styles.center,
                    styles.circle,
                    { backgroundColor: soft },
                  ]}
                >
                  <Icon size={21} color={ink} />
                </View>
                <View style={flex}>
                  <T b>{label}</T>
                  {!!subtitle && <Small>{subtitle}</Small>}
                </View>
                {target === "Tasks" && count > 0 && (
                  <T b color={rust}>
                    {count}
                  </T>
                )}
                <ChevronRight size={17} color={sub} />
              </Row>
            </Tap>
          ))}
        </View>
      ))}
      <Small style={{ marginVertical: 20 }}>
        Демо магазина · Данные хранятся на этом устройстве.
      </Small>
    </Page>
  );
}
export function Section({ navigation, route }) {
  const { commit } = useStore(),
    i = route.params.i;
  return (
    <Page>
      <Bar back="Ещё" />
      <Heading>{links[i][0]}</Heading>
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
