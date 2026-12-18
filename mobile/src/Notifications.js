import React, { useState } from "react";
import { View, Switch, Linking, ActivityIndicator } from "react-native";
import { Bell, ChevronRight } from "lucide-react-native";
import { useIsFocused } from "@react-navigation/native";
import {
  Bar,
  Page,
  T,
  Row,
  Tap,
  Surface,
  Small,
  Tabs,
  Link,
  Button,
  styles,
  ink,
  rust,
  sub,
  flex,
  useStore,
} from "./ui";
import { MenuRow } from "./Controls";
import { PickTime } from "./WorkdayScreens";
import { day, date, money } from "./store.mjs";
import { preferences, quiet } from "./notifications.mjs";

const section = { marginTop: 22, marginBottom: 8 },
  card = {
    borderRadius: 12,
    paddingHorizontal: 16,
    backgroundColor: "#f5f5f4",
  };
function Title({ children }) {
  return (
    <T
      b
      size={30}
      accessibilityRole="header"
      style={{ letterSpacing: -1, marginBottom: 16 }}
    >
      {children}
    </T>
  );
}
export function InboxLink({ navigation, header = false }) {
  const { inbox } = useStore(),
    count = inbox?.count || 0;
  const open = () => navigation.push("Notifications");
  if (!header)
    return (
      <MenuRow
        icon={Bell}
        title="Уведомления"
        amount={count || null}
        onPress={open}
      />
    );
  return (
    <Surface style={{ alignSelf: "flex-end", maxWidth: "100%", flexShrink: 0 }}>
      <Tap
        label="Уведомления"
        accessibilityValue={{
          text: count ? "Непрочитанных " + count : "Нет новых",
        }}
        onPress={open}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingHorizontal: 11,
          paddingVertical: 8,
        }}
      >
        <T b size={15}>
          Уведомления
        </T>
        {!!count && (
          <View
            style={[
              styles.center,
              {
                minWidth: 21,
                minHeight: 21,
                paddingHorizontal: 5,
                borderRadius: 14,
                backgroundColor: rust,
              },
            ]}
          >
            <T b color="#fff" size={12} maxFontSizeMultiplier={1.3}>
              {count > 99 ? "99+" : count}
            </T>
          </View>
        )}
      </Tap>
    </Surface>
  );
}
function target(navigation, row, staff) {
  const { ref: id, kind } = row;
  if (kind === "security") navigation.push(id ? "Team" : "Account");
  else if (kind === "pending") navigation.push("PaymentCheck", { id });
  else if (kind === "task") navigation.push("TaskDetail", { id });
  else if (kind === "late")
    navigation.push(staff ? "StaffPayment" : "Deal", { id });
  else if (kind === "finance") navigation.push("ReceiptHistory", { id });
  else if (kind === "stock")
    navigation.push("Editor", { id, stockVariant: row.variant });
  else if (kind === "evening")
    navigation.push("DayJournal", { date: row.date });
  else if (kind === "draft") navigation.push("Drafts", { reminder: id });
  else navigation.push("NoticeDetail", { notice: row.id });
}
function SyncStatus({ inbox }) {
  const { error, stale, updated, reload } = inbox;
  if (!error && !stale) return null;
  return (
    <View style={{ marginTop: 12 }}>
      <Small color={rust} accessibilityRole="alert">
        {error ||
          "Данные магазина изменились. Обновите их перед переходом к записи."}
      </Small>
      {!!updated && <Small>Последняя синхронизация · {updated}</Small>}
      <Link onPress={reload}>{stale ? "Обновить магазин" : "Повторить"}</Link>
    </View>
  );
}
export function Notifications({ navigation }) {
  const { inbox, db } = useStore();
  const [tab, select] = useState(0);
  const focused = useIsFocused();
  React.useEffect(() => {
    if (focused) inbox.sync?.();
  }, [focused]);
  const rows = inbox.rows.filter((x) => tab || x.open);
  const unread = inbox.rows.filter((x) => !x.read);
  const head = (
    <>
      <Bar back="Назад">
        <Link
          disabled={inbox.loading || !!inbox.error}
          onPress={() => navigation.push("NoticeSettings")}
        >
          Настройки
        </Link>
      </Bar>
      <Title>Уведомления</Title>
      <Tabs
        segmented
        labels={["Требуют внимания", "Все"]}
        index={tab}
        set={select}
      />
      <SyncStatus inbox={inbox} />
      <Row adapt style={{ marginVertical: 8, minHeight: 48 }}>
        <Small>
          {unread.length ? "Непрочитанных · " + unread.length : "Всё прочитано"}
        </Small>
        {!!unread.length && (
          <Link
            disabled={inbox.busy}
            onPress={() => inbox.read(unread.map((x) => x.id))}
          >
            Прочитать все
          </Link>
        )}
      </Row>
    </>
  );
  return (
    <Page
      bg="#fff"
      refresh
      list={{
        data: rows,
        keyExtractor: (x) => x.id,
        ListHeaderComponent: head,
        ListEmptyComponent: inbox.loading ? (
          <ActivityIndicator color={ink} />
        ) : inbox.error ? null : (
          <View style={[card, { paddingVertical: 24, gap: 6 }]}>
            <T b>{tab ? "Уведомлений пока нет" : "Всё в порядке"}</T>
            <Small>
              {tab
                ? "Здесь появятся сводки и напоминания."
                : "Сейчас нет задач, требующих внимания."}
            </Small>
          </View>
        ),
        renderItem: ({ item: x, index }) => (
          <>
            {rows[index - 1]?.date !== x.date && (
              <T b size={18} style={section}>
                {x.date === day ? "Сегодня" : date(x.date, true)}
              </T>
            )}
            <Tap
              style={[styles.line, { paddingVertical: 14, gap: 5 }]}
              disabled={inbox.busy}
              onPress={() => {
                if (x.kind === "security") {
                  inbox.read([x.id]);
                  target(navigation, x, db.member);
                  return;
                }
                if (inbox.verify && x.open && x.kind !== "pending") {
                  inbox.verify(x, (current) => {
                    if (navigation.isFocused())
                      target(navigation, current, db.member);
                  });
                  return;
                }
                inbox.read([x.id]);
                if (!x.open || inbox.stale || inbox.error)
                  navigation.push("NoticeDetail", { notice: x.id });
                else target(navigation, x, db.member);
              }}
            >
              <Row style={{ justifyContent: "flex-start", gap: 6 }}>
                {!x.read && (
                  <View
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 4,
                      backgroundColor: rust,
                    }}
                  />
                )}
                <Small color={x.read ? sub : rust}>
                  {x.time}
                  {!x.open ? " · Завершено" : !x.read ? " · Новое" : ""}
                </Small>
              </Row>
              <Row adapt>
                <T style={{ flexShrink: 1 }} b>
                  {x.title}
                </T>
                {x.amount != null && <T b>{money(x.amount)}</T>}
              </Row>
              <Row>
                <Small style={flex}>{x.detail}</Small>
                <ChevronRight size={16} color={sub} />
              </Row>
            </Tap>
          </>
        ),
      }}
    />
  );
}
export function NoticeDetail({ navigation, route }) {
  const { inbox, db } = useStore();
  const x = inbox.rows.find((r) => r.id === route.params.notice);
  const [expanded, set] = useState(null);
  function verified(fn) {
    if (!inbox.verify) return fn(x);
    inbox.verify(x, (current) => {
      if (navigation.isFocused()) fn(current);
    });
  }
  const go = (id) =>
    verified(() =>
      navigation.push(db.member ? "StaffPayment" : "Deal", { id }),
    );
  return (
    <Page bg="#fff" refresh>
      <Bar back="Назад" />
      <Title>{x?.title || "Уведомление"}</Title>
      <SyncStatus inbox={inbox} />
      {inbox.loading ? (
        <ActivityIndicator />
      ) : !x ? (
        <Small>Запись больше недоступна в этом магазине.</Small>
      ) : (
        <>
          <Small>
            {date(x.date, true)} · {x.time}
          </Small>
          <T style={{ marginTop: 8 }}>{x.detail}</T>
          {!x.open ? (
            <Small style={section}>Вопрос закрыт или условия изменились.</Small>
          ) : inbox.stale || inbox.error ? null : x.groups ? (
            x.groups.map((g) => (
              <View key={g.label}>
                <T b size={20} style={section}>
                  {g.label}
                </T>
                {g.clients.map((c) => {
                  const key = g.label + c.id,
                    many = c.deals.length > 1;
                  return (
                    <View key={key} style={styles.line}>
                      <Tap
                        style={{ paddingVertical: 14, gap: 5 }}
                        onPress={() =>
                          many
                            ? set(expanded === key ? null : key)
                            : go(c.deals[0].id)
                        }
                      >
                        <Row adapt>
                          <T b>{c.name}</T>
                          <T b>{money(c.amount)}</T>
                        </Row>
                        <Small color={many ? rust : sub}>
                          {many
                            ? expanded === key
                              ? "Свернуть"
                              : "Договоров · " + c.deals.length
                            : "№ " +
                              c.deals[0].id +
                              " · " +
                              date(c.deals[0].date)}
                        </Small>
                      </Tap>
                      {expanded === key && many && (
                        <View style={card}>
                          {c.deals.map((d) => (
                            <Tap key={d.id} onPress={() => go(d.id)}>
                              <Row adapt>
                                <T>
                                  № {d.id} · {date(d.date)}
                                </T>
                                <T b>{money(d.amount)}</T>
                              </Row>
                            </Tap>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            ))
          ) : (
            <Button
              style={section}
              onPress={() =>
                verified((current) => target(navigation, current, db.member))
              }
            >
              Открыть запись
            </Button>
          )}
        </>
      )}
    </Page>
  );
}
export function NoticeSettings({ navigation }) {
  const { inbox, db, remote } = useStore();
  const [p, set] = useState(inbox.settings || preferences),
    [error, warn] = useState("");
  const allow = (k) => !db.member || db.member.rights.includes(k);
  function change(k, v) {
    set((old) => ({ ...old, [k]: v }));
    warn("");
  }
  function toggle(key, title) {
    return (
      <Row style={{ minHeight: 56 }}>
        <T style={flex}>{title}</T>
        <Switch
          accessibilityLabel={title}
          value={p[key]}
          onValueChange={(v) => change(key, v)}
        />
      </Row>
    );
  }
  function time(key, title) {
    return (
      <Row adapt style={{ minHeight: 62 }}>
        <T>{title}</T>
        <PickTime label={title} time={p[key]} set={(v) => change(key, v)} />
      </Row>
    );
  }
  async function save() {
    if (!p.days.length) return warn("Выберите хотя бы один рабочий день.");
    if (
      (p.morning && allow("payments") && quiet(p, p.at)) ||
      (p.evening && !db.member && quiet(p, p.close))
    )
      return warn("Время сводки попадает в тихие часы. Выберите другое время.");
    if (await inbox.save(p)) navigation.goBack();
  }
  return (
    <Page bg="#fff" form>
      <Bar back="Назад" />
      <Title>Настройки уведомлений</Title>
      <SyncStatus inbox={inbox} />
      <View style={[card, { paddingVertical: 16, gap: 8 }]}>
        <T b>На этом устройстве</T>
        <Small>
          {!remote
            ? "В демоверсии работает только центр уведомлений."
            : inbox.permission === "denied"
              ? "Уведомления запрещены в настройках телефона."
              : !inbox.configured
                ? "Доставка на телефон пока не подключена."
                : inbox.enabled
                  ? "Уведомления включены."
                  : "Сообщения на телефон выключены."}
        </Small>
        <Small>Имена и суммы видны только в приложении.</Small>
        {remote && inbox.permission === "denied" && (
          <Link onPress={() => Linking.openSettings()}>
            Открыть настройки телефона
          </Link>
        )}
        {remote &&
          inbox.configured &&
          (inbox.enabled || inbox.permission !== "denied") && (
            <Link
              disabled={inbox.busy}
              onPress={() => inbox.enable(!inbox.enabled)}
            >
              {inbox.enabled ? "Отключить на телефоне" : "Включить на телефоне"}
            </Link>
          )}
      </View>
      <T b style={section}>
        События
      </T>
      <View style={card}>
        {allow("payments") && toggle("morning", "Утренняя сводка")}
        {allow("payments") && p.morning && time("at", "Время сводки")}
        {!db.member && (
          <>
            {toggle("task", "Звонки и обещания")}
            {toggle("finance", "Исправления платежей")}
            {toggle("evening", "Итоги дня")}
            {p.evening && time("close", "Время итогов")}
          </>
        )}
        {allow("catalog") && toggle("stock", "Остатки товаров")}
        {allow("catalog") && (
          <Row adapt style={{ paddingBottom: 12 }}>
            <T>Порог остатка</T>
            <Row>
              <Tap
                label="Уменьшить порог"
                style={styles.circle}
                disabled={!p.threshold}
                onPress={() => change("threshold", p.threshold - 1)}
              >
                <T center size={22}>
                  −
                </T>
              </Tap>
              <T b>{p.threshold}</T>
              <Tap
                label="Увеличить порог"
                style={styles.circle}
                disabled={p.threshold >= 9999}
                onPress={() => change("threshold", p.threshold + 1)}
              >
                <T center size={22}>
                  +
                </T>
              </Tap>
            </Row>
          </Row>
        )}
      </View>
      <Small style={{ marginTop: 8 }}>
        Отключённые напоминания останутся в рабочем списке.
      </Small>
      <T b style={section}>
        Рабочие дни
      </T>
      <Row style={{ flexWrap: "wrap", gap: 4, justifyContent: "flex-start" }}>
        {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((v, i) => {
          const n = (i + 1) % 7,
            on = p.days.includes(n);
          return (
            <Tap
              key={v}
              label={v}
              accessibilityState={{ selected: on }}
              style={{
                minWidth: 48,
                borderRadius: 12,
                backgroundColor: on ? ink : "#f5f5f4",
              }}
              onPress={() =>
                change(
                  "days",
                  on ? p.days.filter((x) => x !== n) : [...p.days, n],
                )
              }
            >
              <T center b color={on ? "#fff" : ink}>
                {v}
              </T>
            </Tap>
          );
        })}
      </Row>
      <T b style={section}>
        Тихие часы
      </T>
      <View style={card}>
        {time("start", "Начало")}
        {time("end", "Окончание")}
      </View>
      <Small style={{ marginTop: 10 }}>
        Время магазина · {db.shop?.timeZone || "Europe/Moscow"}.{" "}
        {p.start === p.end
          ? "Тишина выключена."
          : "В эти часы уведомления останутся в приложении."}
      </Small>
      {!!error && (
        <Small color={rust} accessibilityRole="alert">
          {error}
        </Small>
      )}
      <Button
        disabled={inbox.busy || inbox.loading || !!inbox.error}
        style={section}
        onPress={save}
      >
        Сохранить
      </Button>
    </Page>
  );
}
