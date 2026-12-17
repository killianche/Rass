import { getStaff } from "./team.mjs";
import { weekday } from "./store.mjs";
import { workdayDemo as initial } from "./workday.mjs";
import React, { useState } from "react";
import { View, Image, Alert, useWindowDimensions } from "react-native";
import {
  UsersRound,
  BookOpen,
  Box,
  Settings,
  SlidersHorizontal,
  UserRound,
  Banknote,
  ChevronRight,
  X,
  Search,
} from "lucide-react-native";
import {
  T,
  Small,
  Row,
  Bar,
  Heading,
  Page,
  Link,
  Tap,
  Pair,
  Field,
  Tabs,
  useStore,
  styles,
  flex,
  rust,
  ink,
  sub,
  soft,
  white,
  gold,
} from "./ui";
import { Tools } from "./WorkdayScreens";
import { MenuRow } from "./Controls";
import { date, day, money, summary } from "./store.mjs";
import { shopInfo, lookup, defaultPlan, templates } from "./shops.mjs";
const links = [
  "Клиенты",
  "Задачи",
  "Календарь платежей",
  "Поступления",
  "Каталог",
  "Условия рассрочки",
  "Сотрудники",
  "Настройки",
];
const tiles = [
  ["Клиенты", UsersRound, "Clients", { more: true }],
  ["Каталог", Box, "Catalog"],
  ["Журнал операций", BookOpen, "Journal"],
  ["Поступления", Banknote, "Ledger", { more: true }],
];
function Results({ query, clear, navigation }) {
  const { db } = useStore(),
    [idx, set] = useState(0);
  const { clients, items, deals } = lookup(db, query);
  const groups = [
    [
      "Клиенты",
      clients,
      (c) => (
        <MenuRow
          key={c.id}
          title={c.name}
          detail={c.phone}
          icon={UserRound}
          onPress={() =>
            navigation.push("ClientCard", { id: c.id, search: true })
          }
        />
      ),
    ],
    [
      "Товары",
      items,
      (x) => (
        <MenuRow
          key={x.id}
          title={x.name}
          detail={x.service ? "Услуга" : "Товар"}
          icon={Box}
          amount={money(Math.min(...x.variants.map((v) => v[1])))}
          onPress={() => navigation.push("Item", { id: x.id, search: true })}
        />
      ),
    ],
    [
      "Договоры",
      deals,
      (d) => (
        <MenuRow
          key={d.id}
          title={d.client}
          detail={d.name + " · № " + d.id}
          icon={BookOpen}
          amount={money(summary(d).rest)}
          onPress={() => navigation.push("Deal", { id: d.id, search: true })}
        />
      ),
    ],
  ];
  const visible = groups.filter(
    (g, i) => g[1].length && (!idx || idx === i + 1),
  );
  return (
    <>
      <Tabs
        labels={["Все", "Клиенты", "Товары", "Договоры"]}
        index={idx}
        set={set}
      />
      {visible.map(([title, list, render]) => (
        <View key={title}>
          <Small style={{ marginTop: 20 }}>
            {title.toUpperCase()}
            {title === "Договоры" ? " · ОСТАТОК" : ""} · {list.length}
          </Small>
          {(idx ? list : list.slice(0, 3)).map(render)}
        </View>
      ))}
      {!visible.length && (
        <View style={{ marginTop: 85, alignItems: "center" }}>
          <Search size={28} color={sub} />
          <Heading size={25}>Ничего не найдено</Heading>
          <Small>Проверьте написание или последние цифры номера.</Small>
          <Link onPress={clear}>Очистить поиск</Link>
        </View>
      )}
    </>
  );
}
export function More({ navigation }) {
  const { db, remote, quickDemo, logout, openDemo } = useStore(),
    store = shopInfo(db),
    [q, set] = useState(""),
    { width, fontScale } = useWindowDimensions();
  return (
    <Page>
      <Bar>
        <Small>
          {date(day)} · {weekday()}
        </Small>
      </Bar>
      <Row>
        <Heading size={40}>Ещё</Heading>
        <Tools navigation={navigation} />
      </Row>
      <Row
        style={{
          backgroundColor: soft,
          borderRadius: 14,
          paddingHorizontal: 13,
          marginBottom: 12,
        }}
      >
        <Search size={20} color={sub} />
        <Field
          style={[flex, { paddingHorizontal: 0 }]}
          label="Имя, телефон, товар, №"
          placeholder="Имя, телефон, товар, №"
          value={q}
          set={set}
        />
        {!!q && (
          <Tap
            label="Очистить поиск"
            style={[styles.center, { width: 48 }]}
            onPress={() => set("")}
          >
            <X size={18} color={sub} />
          </Tap>
        )}
      </Row>
      {q.trim() ? (
        <Results query={q} clear={() => set("")} navigation={navigation} />
      ) : (
        <>
          {quickDemo && <Link onPress={logout}>Выйти из демоверсии</Link>}
          {openDemo && <Link onPress={openDemo}>Открыть демоверсию</Link>}
          <Tap
            style={{ backgroundColor: ink, borderRadius: 20, padding: 16 }}
            onPress={() => navigation.push("Shop")}
          >
            <Row>
              <Image
                source={require("../assets/mark-cream.png")}
                style={{ width: 50, height: 50 }}
              />
              <View style={[flex, { gap: 4 }]}>
                <Small color={gold}>Мой магазин</Small>
                <T color={white} title size={23}>
                  {store.name}
                </T>
                <Small color={gold}>{store.phone}</Small>
              </View>
              <ChevronRight size={18} color={white} />
            </Row>
          </Tap>
          <Row style={{ flexWrap: "wrap", marginVertical: 12 }}>
            {tiles.map(([name, Icon, target, params]) => (
              <Tap
                key={name}
                style={{
                  width: width / fontScale < 330 ? "100%" : "47%",
                  flexGrow: 1,
                  gap: 9,
                  padding: 14,
                  backgroundColor: soft,
                  borderRadius: 16,
                }}
                onPress={() => navigation.push(target, params)}
              >
                <Icon size={22} color={rust} />
                <T b size={16}>
                  {name}
                </T>
              </Tap>
            ))}
          </Row>
          <MenuRow
            title="Цена рассрочки"
            detail="Способы расчёта для новых продаж"
            icon={SlidersHorizontal}
            onPress={() => navigation.push("Pricing")}
          />
          <MenuRow
            title="Условия рассрочки"
            detail={defaultPlan(db).name + " · по умолчанию"}
            icon={SlidersHorizontal}
            onPress={() => navigation.push("Plans")}
          />
          <MenuRow
            title="Сотрудники"
            detail={
              "С доступом · " + getStaff(db).filter((x) => !x.closed).length
            }
            icon={UsersRound}
            onPress={() => navigation.push("Team")}
          />
          <MenuRow
            title="Мой аккаунт"
            detail={store.owner}
            icon={UserRound}
            onPress={() => navigation.push("Account")}
          />
          <MenuRow
            title="Настройки"
            icon={Settings}
            detail={remote ? "Данные на сервере" : "Данные на этом устройстве"}
            onPress={() => navigation.push("Section", { i: 7 })}
          />
          {!remote && (
            <>
              <Link onPress={() => navigation.push("Examples")}>
                Состояния экрана · демо
              </Link>
              <Link onPress={() => navigation.push("PracticeAccess")}>
                Учебные сценарии доступа
              </Link>
            </>
          )}
        </>
      )}
    </Page>
  );
}
export function Section({ navigation, route }) {
  const { db, commit, remote } = useStore(),
    i = route.params.i;
  return (
    <Page>
      <Bar back="Ещё" />
      <Heading>{links[i]}</Heading>
      {i === 5 &&
        templates(db).map((plan) => (
          <Pair
            key={plan.id}
            line
            label={plan.name}
            value={plan.months + " мес. · " + plan.pct + "%"}
          />
        ))}
      {i === 6 && (
        <MenuRow
          title="Сотрудники"
          detail={
            "С доступом · " + getStaff(db).filter((m) => !m.closed).length
          }
          onPress={() => navigation.push("Team")}
        />
      )}
      {i === 7 && remote && (
        <>
          <Pair label="Хранилище" value="Сервер" />
          <Small>Для обновления потяните список рассрочек вниз.</Small>
        </>
      )}
      {i === 7 && !remote && (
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
                    onPress: () =>
                      commit((old) => ({
                        ...old,
                        ...(old.shop && !old.demo
                          ? { items: [], deals: [], clients: [] }
                          : initial()),
                        operations: [],
                        staff: undefined,
                      })),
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
