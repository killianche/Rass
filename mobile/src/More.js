import { InboxLink } from "./Notifications";
import { getStaff } from "./team.mjs";
import { weekday } from "./store.mjs";
import { workdayDemo as initial } from "./workday.mjs";
import React from "react";
import { View, Alert } from "react-native";
import {
  Store,
  Archive,
  UsersRound,
  BookOpen,
  Box,
  Settings,
  SlidersHorizontal,
  UserRound,
  Banknote,
  ChevronRight,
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
  PassportButton,
  useStore,
  Surface,
  flex,
  rust,
  sub,
} from "./ui";
import { MenuRow } from "./Controls";
import { date, day } from "./store.mjs";
import { shopInfo, defaultPlan, templates } from "./shops.mjs";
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
const shortcuts = [
  ["Клиенты", UsersRound, "Clients", { more: true }],
  ["Журнал операций", BookOpen, "Journal"],
  ["Поступления", Banknote, "Ledger", { more: true }],
];
export function More({ navigation }) {
  const { db, remote, quickDemo, logout, openDemo } = useStore(),
    store = shopInfo(db);
  return (
    <Page>
      <Bar>
        <Small>
          {date(day)} · {weekday()}
        </Small>
      </Bar>
      <Heading size={40}>Ещё</Heading>
      <View style={{ gap: 8, marginBottom: 12 }}>
        <Surface style={{ borderRadius: 24 }}>
          <Tap
            label="Каталог"
            style={{ paddingHorizontal: 18, paddingVertical: 14 }}
            onPress={() => navigation.push("Catalog")}
          >
            <Row style={{ gap: 12 }}>
              <Box size={26} color={rust} strokeWidth={1.6} />
              <View style={[flex, { gap: 2 }]}>
                <T title size={23}>
                  Каталог
                </T>
                <Small>Товары и услуги</Small>
              </View>
              <ChevronRight size={18} color={sub} />
            </Row>
          </Tap>
        </Surface>
        {shortcuts.map(([name, Icon, target, params]) => (
          <Surface key={target}>
            <Tap
              label={name}
              style={{
                paddingHorizontal: 18,
                paddingVertical: 12,
                minHeight: 52,
              }}
              onPress={() => navigation.push(target, params)}
            >
              <Row style={{ gap: 12 }}>
                <Icon size={22} color={rust} />
                <T b style={flex}>
                  {name}
                </T>
                <ChevronRight size={16} color={sub} />
              </Row>
            </Tap>
          </Surface>
        ))}
      </View>
      <MenuRow
        title="Мой магазин"
        detail={store.name}
        icon={Store}
        onPress={() => navigation.push("Shop")}
      />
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
        detail={"С доступом · " + getStaff(db).filter((x) => !x.closed).length}
        icon={UsersRound}
        onPress={() => navigation.push("Team")}
      />
      <InboxLink navigation={navigation} />
      <MenuRow
        title="Мой аккаунт"
        detail={store.owner}
        icon={UserRound}
        onPress={() => navigation.push("Account")}
      />
      <Tap
        onPress={() => navigation.push("DealArchive")}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          marginVertical: 6,
        }}
      >
        <Archive size={16} color={sub} />
        <Small>Архив рассрочек</Small>
      </Tap>
      <MenuRow
        title="Настройки"
        icon={Settings}
        detail={remote ? "Данные на сервере" : "Данные на этом устройстве"}
        onPress={() => navigation.push("Section", { i: 7 })}
      />
      <PassportButton navigation={navigation} params={{ back: "Ещё" }} />
      {quickDemo && <Link onPress={logout}>Выйти из демоверсии</Link>}
      {openDemo && <Link onPress={openDemo}>Открыть демоверсию</Link>}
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
