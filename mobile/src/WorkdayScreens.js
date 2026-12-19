import { quiet, preferences } from "./notifications.mjs";
import { rubles } from "./rubles.mjs";
import { journal } from "./lifecycle.mjs";
import { practiceDay, steps } from "./practice.mjs";
import { weekday } from "./store.mjs";
import { submitCommand } from "./commands.mjs";
import React, { useMemo, useState } from "react";
import {
  Keyboard,
  View,
  StyleSheet,
  useWindowDimensions,
  Platform,
  ScrollView,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Box,
  Wallet,
  Clock,
  CheckCircle2,
} from "lucide-react-native";
import {
  T,
  Tabs,
  counted,
  Small,
  Row,
  Pair,
  Page,
  Heading,
  Hr,
  Tap,
  Bar,
  Add,
  Button,
  Field,
  Link,
  Surface,
  Sheet,
  SearchBox,
  useStore,
  styles,
  flex,
  ink,
  sub,
  rust,
  good,
  paper,
  white,
  border,
} from "./ui";
import { Avatar, Choices, PickDate, Problem, sale } from "./SaleUI";
import { day, date, money, key, summary, dayAfterMonths } from "./store.mjs";
import {
  report,
  dayTotals,
  sum,
  shift,
  onDay,
  kinds,
  tasks,
  taskFor,
} from "./workday.mjs";

const dayTitle = (d) =>
  d === day
    ? "Сегодня"
    : d === shift(day, 1)
      ? "Завтра"
      : d === shift(day, -1)
        ? "Вчера"
        : date(d, d.slice(0, 4) !== day.slice(0, 4));
const labelDate = (d) => date(d, true);
const S = StyleSheet.create({
  line: { ...sale.line, paddingVertical: 13 },
  bounded: { maxWidth: "48%" },
  right: { alignItems: "flex-end", flexShrink: 0, gap: 4 },
  chip: {
    borderRadius: 28,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: border,
  },
  label: { marginTop: 18, marginBottom: 8 },
  short: { flexShrink: 1, gap: 4 },
});
function Period({ period, set }) {
  return (
    <Tabs
      labels={["Сегодня", "7 дней", "За месяц"]}
      index={period}
      set={set}
    />
  );
}
function Entry({ deal, detail, value, status, warn, onPress, done, note }) {
  const { db } = useStore(),
    client = db.clients.find((c) => c.id === deal.clientId);
  return (
    <Tap style={S.line} onPress={onPress}>
      <Row adapt>
        <Row style={S.short}>
          <Avatar client={client} />
          <View style={S.short}>
            <T b>{deal.client}</T>
            <Small>{detail ?? deal.name}</Small>
            {!!note && <Small color={warn ? rust : sub}>{note}</Small>}
          </View>
        </Row>
        <View style={note ? S.right : [S.right, S.bounded]}>
          {done ? (
            <CheckCircle2 color={good} size={21} />
          ) : (
            <T b color={warn ? rust : ink}>
              {value}
            </T>
          )}
          {!!status && <Small color={warn ? rust : sub}>{status}</Small>}
        </View>
      </Row>
    </Tap>
  );
}
function Metric({ label, detail, value, Icon, warn, highlight, onPress }) {
  const c = warn ? rust : ink;
  return (
    <Tap
      style={
        highlight
          ? {
              backgroundColor: "#f2f2f2",
              borderRadius: 12,
              padding: 14,
              marginTop: 16,
            }
          : [styles.line, { paddingVertical: 10 }]
      }
      onPress={onPress}
    >
      <Row adapt>
        <Row style={S.short}>
          <View
            style={[
              styles.center,
              {
                width: highlight ? 24 : 40,
                height: 40,
                borderRadius: 10,
                backgroundColor: highlight ? "transparent" : "#f2f2f2",
              },
            ]}
          >
            <Icon color={c} size={20} />
          </View>
          <View style={S.short}>
            <T b size={16} color={highlight ? c : ink}>
              {label}
            </T>
            <T size={13} color={highlight ? c : sub}>
              {detail}
            </T>
          </View>
        </Row>
        <Row style={{ gap: 4 }}>
          <T b size={16} color={c}>
            {money(value)}
          </T>
          <ChevronRight color={highlight ? c : sub} size={16} />
        </Row>
      </Row>
    </Tap>
  );
}
function chartAmount(value) {
  const n = Math.abs(value);
  if (n >= 1000000)
    return (
      (value / 1000000).toLocaleString("ru-RU", { maximumFractionDigits: 1 }) +
      " млн"
    );
  if (n >= 100000) return Math.round(value / 1000) + " тыс.";
  return value.toLocaleString("ru-RU");
}
function Chart({ r, period, navigation }) {
  const daily = period === 0,
    days = (Date.parse(day) - Date.parse(r.start)) / 86400000 + 1;
  const bars = daily
    ? ["Авансы", "Наличные", "Перевод", "Прочее"].map((label, i) => {
        const amounts = r.income.filter(
          (x) =>
            (x.method === "Первый платёж"
              ? 0
              : x.method === "Наличные"
                ? 1
                : x.method === "Перевод"
                  ? 2
                  : 3) === i,
        );
        return {
          label,
          amount: sum(amounts, (x) => x.value),
          methods: [...new Set(amounts.map((x) => x.method))],
        };
      })
    : Array.from({ length: days }, (_, i) => {
        const iso = shift(r.start, i);
        return {
          iso,
          label: String(Number(iso.slice(-2))),
          amount: onDay(r, iso).received,
        };
      });
  const high = Math.max(1, ...bars.map((x) => Math.abs(x.amount)));
  const { width, fontScale } = useWindowDimensions();
  const available = Math.min(width, 640) - (width < 370 ? 32 : 44);
  const cell = Math.max(
    available / bars.length,
    48,
    (daily ? 82 : period === 2 ? 32 : 48) * fontScale,
  );
  return (
    <>
      <ScrollView
        horizontal
        key={period}
        showsHorizontalScrollIndicator={false}
        scrollsToTop={false}
        contentContainerStyle={{ paddingVertical: 12 }}
      >
        {bars.map(({ label, amount, iso, methods }) => (
          <Tap
            key={label}
            style={{
              width: cell,
              alignItems: "center",
              justifyContent: "flex-end",
              gap: 6,
            }}
            label={(iso ? labelDate(iso) : label) + " · " + money(amount)}
            onPress={() =>
              navigation.push("Ledger", { period, iso, methods, group: label })
            }
          >
            {!!amount && (period !== 2 || amount < 0) && (
              <T center b size={12} color={amount < 0 ? rust : ink}>
                {chartAmount(amount)}
              </T>
            )}
            <View
              style={{
                height: amount
                  ? Math.max(4, (75 * Math.abs(amount)) / high)
                  : 2,
                width: "62%",
                maxWidth: 48,
                backgroundColor: iso === day || amount < 0 ? rust : sub,
                borderTopLeftRadius: 6,
                borderTopRightRadius: 6,
                borderBottomLeftRadius: 2,
                borderBottomRightRadius: 2,
              }}
            />
            <T size={14} color={iso === day ? rust : sub}>
              {label}
            </T>
          </Tap>
        ))}
      </ScrollView>
      {daily && (
        <Small>
          Первые платежи показаны в «Авансах». В «Прочее» входят карта, другие
          способы и возвраты.
        </Small>
      )}
    </>
  );
}
export function Reports({ navigation }) {
  const { width, fontScale } = useWindowDimensions();
  const { db, pending } = useStore(),
    [period, set] = useState(1),
    r = useMemo(() => report(db, period), [db, period]);
  return (
    <Page>
      <Bar>
        <Small>
          {date(day)} · {weekday()}
        </Small>
      </Bar>
      <Row style={{ flexWrap: "wrap", marginTop: 9, marginBottom: 16 }}>
        <Heading
          size={width / fontScale < 300 ? 32 : 40}
          style={{ marginTop: 0, marginBottom: 0, maxWidth: "100%" }}
        >
          Отчёты
        </Heading>
        <Surface style={{ marginLeft: "auto", maxWidth: "100%" }}>
          <Link
            label="Касса"
            accessibilityHint="Открывает сверку наличных за день"
            style={{ paddingHorizontal: 18, paddingVertical: 8 }}
            onPress={() => navigation.push("StoreCash")}
          >
            Касса
          </Link>
        </Surface>
      </Row>
      <Period period={period} set={set} />
      <Row adapt style={{ marginTop: 8 }}>
        <Small>Поступления</Small>
        <Link onPress={() => navigation.push("Ledger", { period })}>
          Все записи
        </Link>
      </Row>
      <T size={38} b style={{ letterSpacing: -1.5 }}>
        {money(r.received)}
      </T>
      {!!r.refunds && (
        <>
          <Pair label="Всего получено" value={money(r.gross)} />
          <Pair label="Возвраты" value={money(r.refunds)} />
          <Pair label="Чистое поступление" value={money(r.received)} />
        </>
      )}
      {pending && (
        <Small>
          Ожидает проверки · № {pending.dealId} · {money(pending.event.value)}
        </Small>
      )}
      <Chart r={r} period={period} navigation={navigation} />
      <Metric
        label="Продажи"
        detail={
          counted(r.sales.length, "продажа", "продажи", "продаж") +
          [" сегодня", " за неделю", " за месяц"][period]
        }
        Icon={Box}
        value={r.sold}
        onPress={() => navigation.push("Ledger", { sales: true, period })}
      />
      {!!r.adjustment && (
        <Pair label="Изменения цены" value={money(r.adjustment)} />
      )}
      <Metric
        label="Долг клиентов"
        detail={counted(
          r.balances.length,
          "открытая рассрочка",
          "открытые рассрочки",
          "открытых рассрочек",
        )}
        Icon={Wallet}
        value={r.debt}
        onPress={() => navigation.push("Balances")}
      />
      <Metric
        label="Из них просрочено"
        warn={r.late > 0}
        detail={counted(
          r.overdue.length,
          "рассрочка",
          "рассрочки",
          "рассрочек",
        )}
        Icon={Clock}
        value={r.late}
        onPress={() => navigation.push("Balances", { late: true })}
      />
      <Metric
        label="Сегодня по графику"
        highlight
        warn={r.today.left > 0}
        detail={
          r.today.left
            ? "Осталось получить"
            : r.today.plan
              ? "Всё получено"
              : "Нет платежей"
        }
        Icon={CalendarDays}
        value={r.today.left}
        onPress={() => navigation.push("Calendar", { back: "Отчёты" })}
      />
      {db.deals.some((d) => d.stop && summary(d).late) && (
        <Link onPress={() => navigation.push("Stopped")}>
          Платежи прекращены
        </Link>
      )}
    </Page>
  );
}
function Entries({ list, navigation, calendar = false }) {
  return list.map((x, i) => (
    <React.Fragment key={i}>
      {!calendar && x.date !== list[i - 1]?.date && (
        <Small style={S.label}>{dayTitle(x.date).toUpperCase()}</Small>
      )}
      <Entry
        deal={x.deal}
        detail={calendar ? x.deal.name : x.method}
        value={money(x.value)}
        warn={x.value < 0}
        status={calendar ? x.method : x.deal.name}
        onPress={() => navigation.push("Deal", { id: x.deal.id })}
      />
    </React.Fragment>
  ));
}
export function Ledger({ route, navigation }) {
  const p = route.params || {},
    [period, set] = useState(p.period ?? 1),
    { db } = useStore(),
    r = useMemo(() => report(db, period), [db, period]);
  const filtered = p.iso || p.methods;
  const list = r.income.filter(
    (x) =>
      (!p.iso || x.date === p.iso) &&
      (!p.methods || p.methods.includes(x.method)),
  );
  return (
    <Page>
      <Bar back={p.back ?? (p.more ? "Ещё" : "Отчёты")} />
      <Heading>{p.sales ? "Продажи" : "Поступления"}</Heading>
      {filtered ? (
        <Small>{p.iso ? labelDate(p.iso) : p.group}</Small>
      ) : (
        <Period period={period} set={set} />
      )}
      {!p.sales &&
        !p.methods &&
        (db.reportRevisions || [])
          .filter((x) =>
            p.iso ? x.date === p.iso : x.date >= r.start && x.date <= day,
          )
          .map((x) => (
            <Small key={x.key + x.date}>
              Пересчитано за {date(x.date)} · {money(x.before)} →{" "}
              {money(x.after)} · {x.actor}
            </Small>
          ))}
      {p.sales ? (
        <>
          <Small style={S.label}>Сумма заключённых договоров</Small>
          <T b size={36}>
            {money(r.sold)}
          </T>
          <Pair label="Первоначальные платежи" value={money(r.deposits)} />
          <Pair label="Начисленная наценка" value={money(r.markup)} />
          {r.adjustments.map((x) => (
            <Link
              key={x.key}
              onPress={() => navigation.push("Operation", { entry: x })}
            >
              Изменение цены · № {x.id} · {date(x.date)} · {money(x.value)}
            </Link>
          ))}
          {!!r.adjustment && (
            <Pair
              label="С учётом изменений за период"
              value={money(r.sold + r.adjustment)}
            />
          )}
          <Small style={S.label}>ПРОДАЖИ · {r.sales.length}</Small>
          {r.sales.map((d) => (
            <Entry
              key={d.id}
              deal={d}
              value={money(d.originalTotal ?? d.total)}
              status={date(d.start)}
              onPress={() => navigation.push("Deal", { id: d.id })}
            />
          ))}
          <Small style={sale.gap}>
            По дате оформления, включая возвращённые товары. Возвраты видны в
            поступлениях. Наценка не учитывает расходы.
          </Small>
        </>
      ) : (
        <>
          <T b size={36} style={S.label}>
            {money(sum(list, (x) => x.value))}
          </T>
          <Small>По дате получения · записей {list.length}</Small>
          {list.some((x) => x.value < 0) && (
            <Pair
              label="Возвраты"
              value={money(-sum(list, (x) => Math.min(x.value, 0)))}
            />
          )}
          <Entries list={list} navigation={navigation} />
          {!list.length && (
            <Small style={sale.gap}>За этот период поступлений нет</Small>
          )}
        </>
      )}
    </Page>
  );
}
export function Balances({ route, navigation }) {
  const { db } = useStore(),
    [range, set] = useState(0),
    late = route.params?.late,
    r = useMemo(() => report(db), [db]);
  const intervals = [
    "Все",
    "1–7 дн.",
    "8–30 дн.",
    "31–60 дн.",
    "61–90 дн.",
    "91+ дн.",
  ];
  const bin = (n) => (n <= 7 ? 1 : n <= 30 ? 2 : n <= 60 ? 3 : n <= 90 ? 4 : 5);
  const list = late
    ? r.overdue.filter((x) => !range || bin(x.days) === range)
    : r.balances;
  return (
    <Page>
      <Bar back="Отчёты" />
      <Heading>{late ? "Просрочки" : "Долг клиентов"}</Heading>
      <T b size={36} color={late ? rust : ink}>
        {money(sum(list, (x) => (late ? x.late : x.rest)))}
      </T>
      {late ? (
        <>
          <Row
            style={{
              ...sale.gap,
              justifyContent: "flex-start",
              flexWrap: "wrap",
            }}
          >
            {intervals.map((label, i) =>
              !i || r.overdue.some((x) => bin(x.days) === i) ? (
                <Tap
                  key={label}
                  style={[
                    S.chip,
                    { backgroundColor: i === range ? ink : paper },
                  ]}
                  accessibilityState={{ selected: i === range }}
                  onPress={() => set(i)}
                >
                  <T size={15} color={range === i ? white : ink}>
                    {label}
                  </T>
                </Tap>
              ) : null,
            )}
          </Row>
          <Small>
            Срок от первого непогашенного платежа. Сумма включает только
            пропущенные платежи.
          </Small>
        </>
      ) : (
        <>
          <Pair label="В том числе просрочено" value={money(r.late)} />
          <Small style={S.label}>ПО УБЫВАНИЮ ОСТАТКА</Small>
        </>
      )}
      {list.map((x) => (
        <Entry
          key={x.deal.id}
          deal={x.deal}
          warn={late}
          value={money(late ? x.late : x.rest)}
          status={
            late
              ? x.days +
                " дн. · " +
                counted(x.overdue.length, "платёж", "платежа", "платежей")
              : x.late
                ? "Просрочено " + money(x.late)
                : "По графику"
          }
          onPress={() => navigation.push("Deal", { id: x.deal.id })}
        />
      ))}
      {!list.length && (
        <Small style={sale.gap}>
          {late ? "Просрочек нет" : "Открытых договоров нет"}
        </Small>
      )}
      {late && (
        <Link onPress={() => navigation.push("Tasks")}>Открыть задачи</Link>
      )}
    </Page>
  );
}
export function Calendar({ route, navigation }) {
  const { db } = useStore(),
    [iso, select] = useState(day),
    [mode, set] = useState("По графику");
  const r = useMemo(() => report(db), [db]),
    first = iso.slice(0, 8) + "01",
    next = dayAfterMonths(first, 1);
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  const received = mode === "Получено",
    d = onDay(r, iso);
  const { fontScale, width } = useWindowDimensions(),
    cell = Math.max((width - (width < 370 ? 32 : 44)) / 7, 44 * fontScale);
  const month = new Date(first)
    .toLocaleString("ru-RU", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    })
    .replace(/\s*г\.$/, "");
  return (
    <Page>
      <Bar back={route.params?.back || "Отчёты"}>
        <Link onPress={() => select(day)}>Сегодня</Link>
      </Bar>
      <Heading>Календарь</Heading>
      <Choices labels={["По графику", "Получено"]} value={mode} set={set} />
      <Row style={S.label}>
        <T b style={flex}>
          {month[0].toUpperCase() + month.slice(1)}
        </T>
        <Tap
          style={styles.circle}
          label="Предыдущий месяц"
          onPress={() => select(dayAfterMonths(first, -1))}
        >
          <ChevronLeft size={20} color={ink} />
        </Tap>
        <Tap
          style={styles.circle}
          label="Следующий месяц"
          onPress={() => select(next)}
        >
          <ChevronRight size={20} color={ink} />
        </Tap>
      </Row>
      <ScrollView horizontal scrollsToTop={false}>
        <View
          style={{
            width: cell * 7 + 0.25,
            flexDirection: "row",
            flexWrap: "wrap",
          }}
        >
          {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((v, i) => (
            <Small
              key={v}
              style={{ width: cell, textAlign: "center", marginBottom: 7 }}
              color={i > 4 ? rust : sub}
            >
              {v}
            </Small>
          ))}
          {Array.from(
            { length: offset + Number(shift(next, -1).slice(-2)) },
            (_, i) => {
              if (i < offset) return <View key={i} style={{ width: cell }} />;
              const dateKey = shift(first, i - offset),
                info = onDay(r, dateKey);
              const active = iso === dateKey,
                today = day === dateKey;
              const status = received
                ? info.income.length
                  ? "Получено"
                  : ""
                : !info.plan
                  ? ""
                  : !info.left
                    ? "Закрыто"
                    : dateKey < day
                      ? "Просрочено"
                      : "К оплате";
              return (
                <Tap
                  key={i}
                  label={labelDate(dateKey)}
                  accessibilityState={{ selected: active }}
                  accessibilityValue={{ text: status }}
                  onPress={() => select(dateKey)}
                  style={{
                    width: cell,
                    alignItems: "center",
                    minHeight: Math.max(48, cell),
                  }}
                >
                  <View
                    style={[
                      styles.center,
                      {
                        height: cell - 4,
                        width: cell - 4,
                        borderRadius: 14,
                        borderColor: today ? rust : "transparent",
                        borderWidth: 1,
                        backgroundColor: active
                          ? today
                            ? rust
                            : ink
                          : "transparent",
                      },
                    ]}
                  >
                    <T b={active} size={16} color={active ? white : ink}>
                      {i - offset + 1}
                    </T>
                    <View
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 3,
                        marginTop: 2,
                        backgroundColor: !status
                          ? "transparent"
                          : active
                            ? white
                            : status === "Просрочено"
                              ? rust
                              : status === "К оплате"
                                ? sub
                                : good,
                      }}
                    />
                  </View>
                </Tap>
              );
            },
          )}
        </View>
      </ScrollView>
      <Row
        style={[sale.gap, { flexWrap: "wrap", justifyContent: "flex-start" }]}
      >
        {(received
          ? [[good, "Поступления и возвраты"]]
          : [
              [rust, "Просрочено"],
              [sub, "К оплате"],
              [good, "Закрыто"],
            ]
        ).map(([color, label]) => (
          <Row key={label} style={{ gap: 4 }}>
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: color,
              }}
            />
            <T size={14} color={sub}>
              {label}
            </T>
          </Row>
        ))}
      </Row>
      <Row adapt style={sale.line}>
        <T title size={25}>
          {date(iso)}
        </T>
        <T b>
          {received ? "Итого " : "Осталось "}
          {money(received ? d.received : d.left)}
        </T>
      </Row>
      {received ? (
        <>
          <Pair
            label="Получено"
            value={money(sum(d.income, (x) => Math.max(x.value, 0)))}
          />
          <Pair
            label="Выдано"
            value={money(sum(d.income, (x) => Math.max(-x.value, 0)))}
          />
          <Small>За вычетом возвратов за день</Small>
          <Entries navigation={navigation} list={d.income} calendar />
          {!d.income.length && (
            <Small center style={sale.gap}>
              За этот день поступлений нет
            </Small>
          )}
        </>
      ) : (
        <>
          <Small>
            План {money(d.plan)} · Зачтено {money(d.paid)}
          </Small>
          {d.due.map((x) => (
            <Entry
              key={x.deal.id}
              deal={x.deal}
              value={money(x.rest || x.value)}
              warn={!!x.rest && iso < day}
              status={
                !x.rest
                  ? "Получено"
                  : (iso < day
                      ? "Просрочено"
                      : x.rest < x.value
                        ? "Осталось"
                        : "К оплате") +
                    (x.rest < x.value ? " из " + money(x.value) : "")
              }
              onPress={() => navigation.push("Deal", { id: x.deal.id })}
            />
          ))}
          {!d.due.length && (
            <Small center style={sale.gap}>
              На этот день платежей нет
            </Small>
          )}
        </>
      )}
    </Page>
  );
}
export function Tasks({ navigation, route }) {
  const { db } = useStore(),
    [tab, set] = useState("Сегодня"),
    [add, open] = useState(false),
    [query, search] = useState("");
  const labels = ["Сегодня", "Позже", "Готово"],
    idx = labels.indexOf(tab),
    t = tasks(db);
  const list = [t.today, t.later, t.done][idx];
  const groups = new Map();
  for (const x of list) {
    const id = x.deal.clientId;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(x);
  }
  const candidates = add
    ? db.deals.filter(
        (d) =>
          summary(d).rest &&
          [d.client, d.name, d.id]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase()),
      )
    : [];
  return (
    <Page>
      <Bar back={route.params?.back || "Назад"} />
      <Row>
        <Heading style={flex}>Задачи</Heading>
        <Add
          label="Новая задача"
          onPress={() => {
            search("");
            open(true);
          }}
        />
      </Row>
      <Choices labels={labels} value={tab} set={set} />
      <Small style={S.label}>
        {
          [
            "Сегодня и пропущенные",
            "Запланированные контакты",
            "Выполненные задачи",
          ][idx]
        }{" "}
        · {list.length}
      </Small>
      {[...groups.values()].flatMap((group) =>
        group.map((x) => (
          <Entry
            key={x.deal.id}
            deal={x.deal}
            done={x.done}
            warn={!x.done && x.date < day}
            value={x.date === day ? x.time : dayTitle(x.date)}
            note={(!x.done && x.date < day ? "Пропущено · " : "") + x.kind}
            status={
              x.done
                ? x.deal.task.done
                  ? "Завершено вручную"
                  : "Выполнено"
                : money(x.left || summary(x.deal).due)
            }
            onPress={() => navigation.push("TaskDetail", { id: x.deal.id })}
          />
        )),
      )}
      {!list.length && (
        <Small center style={sale.gap}>
          Здесь пока нет задач
        </Small>
      )}
      <Sheet title="Выберите договор" show={add} close={() => open(false)}>
        <SearchBox
          placeholder="Клиент, товар или № договора"
          text={query}
          set={search}
        />
        {candidates.map((d) => (
          <Entry
            key={d.id}
            deal={d}
            detail={d.name + " · № " + d.id}
            value={money(summary(d).rest)}
            onPress={() => {
              open(false);
              navigation.push("TaskDetail", { id: d.id });
            }}
          />
        ))}
        {!candidates.length && <Small>Нет подходящих открытых договоров</Small>}
      </Sheet>
    </Page>
  );
}
function Contact({ d }) {
  const { db } = useStore(),
    c = db.clients.find((c) => c.id === d.clientId);
  return (
    <Row style={sale.gap}>
      <Avatar client={c} />
      <View style={flex}>
        <T title size={25}>
          {c.name}
        </T>
        <Small>{c.phone || "Телефон не указан"}</Small>
      </View>
    </Row>
  );
}
export function TaskDetail({ navigation, route }) {
  const { db, commit } = useStore(),
    d = db.deals.find((x) => x.id === route.params.id),
    s = summary(d),
    t = taskFor(d);
  return (
    <Page>
      <Bar back="Задачи">
        <Link onPress={() => navigation.push("Deal", { id: d.id })}>
          Договор
        </Link>
      </Bar>
      {!!route.params.notice && (
        <T style={[sale.block, { color: good, backgroundColor: "#e3eee2" }]}>
          {route.params.notice}
        </T>
      )}
      <Contact d={d} />
      <Pair label={d.name} value={money(s.rest)} b />
      <Small>Остаток по договору от {labelDate(d.start)}</Small>
      {!!s.late && (
        <>
          <Pair label="Просрочено" value={money(s.late)} color={rust} />
          <Small color={rust}>С {labelDate(s.next.date)}</Small>
        </>
      )}
      {t && (
        <View style={sale.block}>
          <Row adapt>
            <T b>{t.kind}</T>
            <Small>
              {t.done
                ? d.returned
                  ? "Закрыто при завершении"
                  : d.priceChange && !s.rest
                    ? "Закрыто при изменении цены"
                    : t.done && t.left
                      ? "Напоминание закрыто"
                      : "Выполнено"
                : dayTitle(t.date) + " · " + t.time}
            </Small>
          </Row>
          {!!t.amount && (
            <>
              <Pair label="Обещано" value={money(t.amount)} />
              {t.left !== t.amount && (
                <Pair label="Осталось по обещанию" value={money(t.left)} />
              )}
            </>
          )}
          {!!t.left && !t.done && (
            <Small>
              Завершение напоминания не засчитывает оплату. При отмене платежа
              сумма обещания пересчитается.
            </Small>
          )}
          {!!t.note && <T>{t.note}</T>}
        </View>
      )}
      {!!s.rest && (
        <>
          <Button
            style={sale.gap}
            onPress={() =>
              navigation.push("Conversation", { id: d.id, fromTask: true })
            }
          >
            Записать разговор
          </Button>
          <Tap
            style={[S.chip, styles.center]}
            onPress={() =>
              navigation.push("Payment", { id: d.id, fromTask: true })
            }
          >
            <T b>Записать платёж</T>
          </Tap>
        </>
      )}
      {!!t?.left && !t.done && !db.member && (
        <Postpone key={t.key + t.date} task={t} />
      )}
      {t && !t.done && (
        <Link
          onPress={() => {
            submitCommand(commit, "finish", { id: d.id }, () =>
              navigation.goBack(),
            );
          }}
        >
          Завершить задачу
        </Link>
      )}
    </Page>
  );
}
export function PickTime({ time, set, label = "Время" }) {
  const [temp, change] = useState(null),
    ios = Platform.OS === "ios",
    close = () => change(null);
  const picker = temp && (
    <DateTimePicker
      mode="time"
      display={ios ? "spinner" : "default"}
      themeVariant="light"
      locale="ru-RU"
      is24Hour
      value={new Date(day + "T" + temp + ":00")}
      onDismiss={close}
      onValueChange={(_, v) => {
        const t = [v.getHours(), v.getMinutes()]
          .map((x) => String(x).padStart(2, "0"))
          .join(":");
        if (ios) change(t);
        else {
          set(t);
          close();
        }
      }}
    />
  );
  return (
    <>
      <Tap
        label={label}
        accessibilityValue={{ text: time }}
        style={styles.field}
        onPress={() => change(time)}
      >
        <T>{time}</T>
      </Tap>
      {ios ? (
        <Sheet title="Время" show={!!temp} close={close}>
          {picker}
          <Button
            onPress={() => {
              set(temp);
              close();
            }}
          >
            Готово
          </Button>
        </Sheet>
      ) : (
        picker
      )}
    </>
  );
}
export function Conversation({ route, navigation }) {
  const { db, commit, inbox } = useStore(),
    d = db.deals.find((x) => x.id === route.params.id);
  const [kind, select] = useState(summary(d).rest ? kinds[0] : kinds[4]),
    [amount, set] = useState(String(summary(d).due)),
    [when, pick] = useState(shift(day, 1)),
    [time, choose] = useState("11:00"),
    [note, type] = useState(""),
    [error, msg] = useState(""),
    [token] = useState(key);
  const only = kind === kinds[4];
  function save() {
    try {
      submitCommand(
        commit,
        "conversation",
        {
          id: d.id,
          input: {
            key: token,
            kind,
            note,
            date: when,
            time,
            amount: rubles(amount),
          },
        },
        () => {
          navigation.popTo(
            route.params.fromTask ? "TaskDetail" : "Deal",
            {
              id: d.id,
              notice: only
                ? "Заметка сохранена"
                : "Напоминание · " + labelDate(when) + " в " + time,
            },
            { merge: true },
          );
        },
      );
    } catch (e) {
      msg(e.message);
    }
  }
  return (
    <Page>
      <Bar back="Отмена">
        <Link onPress={save}>Сохранить</Link>
      </Bar>
      <Heading>Разговор</Heading>
      <Contact d={d} />
      <Row style={{ flexWrap: "wrap", gap: 8 }}>
        {(summary(d).rest ? kinds : [kinds[4]]).map((label) => (
          <Tap
            key={label}
            accessibilityState={{ selected: kind === label }}
            style={[
              S.chip,
              {
                flexGrow: 1,
                flexBasis: "46%",
                backgroundColor: label === kind ? ink : paper,
                paddingHorizontal: 6,
              },
            ]}
            onPress={() => select(label)}
          >
            <T b center size={15} color={label === kind ? white : ink}>
              {label}
            </T>
          </Tap>
        ))}
      </Row>
      {kind === kinds[1] && (
        <>
          <Small style={S.label}>Обещанная сумма, ₽</Small>
          <Field
            label="Обещанная сумма"
            numeric
            selectTextOnFocus
            value={amount}
            set={set}
          />
        </>
      )}
      {!only && (
        <Row adapt>
          <View style={{ flexGrow: 1 }}>
            <Small style={S.label}>Когда проверить</Small>
            <PickDate
              label="Когда проверить"
              min={day}
              value={when}
              set={pick}
            />
          </View>
          <View style={{ flexGrow: 1 }}>
            <Small style={S.label}>Время</Small>
            <PickTime time={time} set={choose} />
          </View>
        </Row>
      )}
      {!only && quiet(inbox?.settings || preferences, time) && (
        <Small color={rust}>
          Тихие часы. Чтобы получить уведомление на телефон, выберите другое
          время.
        </Small>
      )}
      <Small style={S.label}>Итог разговора</Small>
      <Field
        label="Итог разговора"
        multiline
        maxLength={1200}
        value={note}
        set={type}
        style={{ minHeight: 112, textAlignVertical: "top" }}
      />
      <Small style={sale.gap}>
        {only
          ? "Заметка не изменит напоминание."
          : "Обещание не меняет долг и график. Новое напоминание заменит текущее по этой рассрочке."}
      </Small>
      <Problem message={error} />
    </Page>
  );
}

function DaySummary({ r, training = false, showDebt = true }) {
  return (
    <View style={{ gap: 4, marginTop: 20 }}>
      {training ? (
        <>
          <Small>Остаток в кассе</Small>
          <T b size={32}>
            {money(r.cash)}
          </T>
        </>
      ) : (
        <T b size={19} accessibilityRole="header">
          Итоги дня
        </T>
      )}
      <Pair small label="Поступило" value={money(r.gross)} />
      <Pair small label="Выдано" value={money(r.refunds)} />
      <Pair b label="Чистый приток" value={money(r.net)} />
      <Hr space={6} />
      <Pair small label="По карте" value={money(r.card)} />
      <Pair small label="Переводом" value={money(r.transfer)} />
      {!!r.other && <Pair small label="Другое" value={money(r.other)} />}
      {r.unknown && (
        <Pair
          small
          label="Способ не указан"
          value={money(r.net - r.cash - r.card - r.transfer - r.other)}
        />
      )}
      {!!r.adjustment && (
        <Row adapt style={{ minHeight: 48 }}>
          <View style={flex}>
            <T>Изменение цены</T>
            <Small>Без поступления</Small>
          </View>
          <T b style={{ flexShrink: 0 }}>
            {money(r.adjustment)}
          </T>
        </Row>
      )}
      {showDebt && (
        <>
          <Hr space={6} />
          <Pair label="Долг клиентов" value={money(r.debt)} />
        </>
      )}
    </View>
  );
}
function DayEvents({ rows }) {
  return rows.map(([title, detail, value], i) => (
    <View key={i} style={{ paddingLeft: 20 }}>
      <View
        style={{
          position: "absolute",
          left: 5,
          width: 1,
          top: i === 0 ? "50%" : 0,
          bottom: i === rows.length - 1 ? "50%" : 0,
          backgroundColor: border,
        }}
      />
      <View
        style={{
          position: "absolute",
          left: 1,
          width: 9,
          height: 9,
          borderRadius: 5,
          top: "50%",
          marginTop: -4,
          backgroundColor: rust,
        }}
      />
      <Row adapt style={S.line}>
        <View style={flex}>
          <T b>{title}</T>
          <Small>{detail}</Small>
        </View>
        <T b>{value == null ? "—" : money(value)}</T>
      </Row>
    </View>
  ));
}
export function DayJournal({ route }) {
  const { db } = useStore();
  const iso = route.params.date;
  const entries = journal(db).filter((e) => e.date === iso || e.actual === iso);
  return (
    <Page>
      <Bar back="Сверка" />
      <Heading>Журнал дня</Heading>
      <Small style={sale.gap}>{date(iso, true)}</Small>
      {!entries.length && <Small>Записей за этот день нет</Small>}
      <DayEvents
        rows={entries.map((e) => [
          e.title,
          [
            e.loggedAt
              ? new Date(e.loggedAt).toLocaleTimeString("ru-RU", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: db.shop?.timeZone || "Europe/Moscow",
                })
              : null,
            e.actor,
            e.id && "№ " + e.id,
            e.method,
            e.date !== iso && "Записано " + date(e.date, true),
            e.actual && e.actual !== iso && "За " + date(e.actual, true),
            e.reason,
          ]
            .filter(Boolean)
            .join(" · "),
          e.value && ["Расторжение", "Полный возврат"].includes(e.title)
            ? -e.value
            : e.value,
        ])}
      />
    </Page>
  );
}
export function PracticeChange({ navigation }) {
  const [stage, next] = useState(0);
  const received = 15000,
    debt = 10000,
    extra = received - debt,
    done = stage === 2;
  return (
    <Page>
      <Bar
        back="Сверка кассы"
        onBack={stage === 1 ? () => next(0) : undefined}
      />
      <Heading>
        {["Сверх остатка", "Вернуть излишек", "Сверка завершена"][stage]}
      </Heading>
      <Small style={sale.gap}>Учебный пример · Амир Алиев · № 115</Small>
      <View style={sale.block}>
        <Small>{done ? "Осталось вернуть" : "Излишек"}</Small>
        <T b size={32}>
          {money(done ? 0 : extra)}
        </T>
        <Pair label="Получено наличными" value={money(received)} />
        <Pair label="Долг до оплаты" value={money(debt)} />
        <Pair label={done ? "Зачтено" : "К зачёту"} value={money(debt)} />
      </View>
      {done ? (
        <>
          <DayEvents
            rows={[
              ["Принято", "Наличные", received],
              ["Возвращено", "Наличные", -extra],
              ["Остаток по договору", "Закрыт", 0],
            ]}
          />
          <Button style={sale.gap} onPress={() => navigation.goBack()}>
            К сверке кассы
          </Button>
        </>
      ) : (
        <>
          <Small style={sale.gap}>
            {stage
              ? "Подтвердите только после выдачи денег клиенту."
              : "Излишек учитываем отдельно до возврата."}
          </Small>
          <Button onPress={() => next(stage + 1)}>
            {stage
              ? "Выдал " + money(extra) + " наличными"
              : "Проверить возврат"}
          </Button>
          {stage === 1 && <Link onPress={() => next(0)}>Назад к сверке</Link>}
        </>
      )}
      <Small style={sale.gap}>
        Пример не меняет кассу и договоры магазина.
      </Small>
    </Page>
  );
}

export function PracticeDay({ route }) {
  const [n, step] = useState(route.params?.step ?? 0);
  const [detail, open] = useState(false);
  const r = useMemo(() => practiceDay(n), [n]);
  const done = n === steps.length,
    rows = steps
      .slice(0, n)
      .reverse()
      .slice(0, detail ? n : 2);
  return (
    <Page key={detail ? "log" : "summary"}>
      <Bar
        back={detail ? "Сверка" : "Отчёты"}
        onBack={detail ? () => open(false) : undefined}
      />
      <Heading>
        {detail ? "Журнал дня" : done ? "Сверка дня" : "Контрольный день"}
      </Heading>
      <Small style={sale.gap}>
        Учебный магазин «Север» · {n} из {steps.length}
      </Small>
      {!detail && <DaySummary r={r} training />}
      <DayEvents
        rows={rows.map(([time, title, actor, value]) => [
          title,
          time + " · " + actor,
          value,
        ])}
      />
      {detail ? (
        <Button style={sale.gap} onPress={() => open(false)}>
          К сверке
        </Button>
      ) : (
        <>
          {!done && (
            <>
              <Small style={sale.gap}>
                Далее · {steps[n][0]} · {steps[n][1]}
              </Small>
              <Button onPress={() => step(n + 1)}>Следующий шаг</Button>
            </>
          )}
          {!!n && (
            <Button style={sale.gap} onPress={() => open(true)}>
              Журнал дня
            </Button>
          )}
          {!!n && <Link onPress={() => step(0)}>Начать заново</Link>}
          <Small>
            Вымышленные данные. Записи вашего магазина не изменятся.
          </Small>
        </>
      )}
    </Page>
  );
}

function Postpone({ task }) {
  const { commit } = useStore();
  const min = task.date < day ? day : shift(task.date, 1);
  const [when, pick] = useState(min),
    [open, show] = useState(false),
    [error, msg] = useState("");
  const close = () => {
    show(false);
    msg("");
    pick(min);
  };
  function save() {
    try {
      submitCommand(
        commit,
        "postpone",
        { id: task.deal.id, key: task.key, from: task.date, date: when },
        close,
        msg,
      );
    } catch (e) {
      msg(e.message);
    }
  }
  return (
    <>
      <Link onPress={() => show(true)}>Перенести срок</Link>
      <Sheet show={open} close={close} title="Новый срок">
        <Pair label="Осталось по обещанию" value={money(task.left)} />
        <PickDate label="Новая дата" value={when} set={pick} min={min} />
        <Small style={sale.gap}>
          Меняется только срок обещания. Сумма долга и график сохранятся.
        </Small>
        <Problem message={error} />
        <Button onPress={save}>Сохранить новый срок</Button>
      </Sheet>
    </>
  );
}

export function StoreCash({ navigation }) {
  const { db, commit, pending } = useStore(),
    [iso, select] = useState(day),
    [text, type] = useState(""),
    [saved, setSaved] = useState(false),
    [error, msg] = useState("");
  const r = useMemo(() => dayTotals(db, iso), [db, iso]);
  const { cash: expected, unknown } = r;
  const value = rubles(text);
  const difference = value - expected;
  const valid = Number.isSafeInteger(value) && iso <= day && !pending;
  const past = (db.operations || []).filter(
    (o) => o.title === "Сверка кассы" && o.actual === iso,
  );
  function save() {
    try {
      submitCommand(
        commit,
        "cashCheck",
        { date: iso, value },
        () => {
          Keyboard.dismiss();
          setSaved(true);
          type("");
          msg("");
        },
        msg,
      );
    } catch (e) {
      msg(e.message);
    }
  }
  return (
    <Page>
      <Bar back="Отчёты">
        <Surface>
          <Link
            color={ink}
            style={{ paddingHorizontal: 16, paddingVertical: 8 }}
            onPress={() => {
              Keyboard.dismiss();
              navigation.push("DayJournal", { date: iso });
            }}
          >
            Журнал дня
          </Link>
        </Surface>
      </Bar>
      <Row style={{ marginTop: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <Heading size={40} style={{ marginTop: 0, marginBottom: 0 }}>
          Касса
        </Heading>
        <PickDate
          label="Дата сверки"
          glassLabel={date(iso, true)}
          value={iso}
          set={(v) => {
            if (v === iso) return;
            setSaved(false);
            select(v);
            type("");
            msg("");
          }}
          max={day}
        />
      </Row>
      <Surface
        interactive={false}
        style={{ borderRadius: 20, padding: 16, gap: 8, flexShrink: 0 }}
      >
        <Small color={ink} accessibilityHint="За день без начального остатка">
          Наличные по журналу
        </Small>
        <T b size={34} style={{ letterSpacing: -1.3 }}>
          {money(expected)}
        </T>
        {unknown && (
          <Small color={rust}>
            Операции без способа оплаты не учтены в сверке
          </Small>
        )}
        <Hr space={4} />
        <Small color={ink}>Наличные по факту</Small>
        <Field
          label="Наличные по факту"
          numeric
          placeholder="За день, ₽"
          value={text}
          set={(v) => {
            setSaved(false);
            type(v);
            msg("");
          }}
          style={{
            backgroundColor: paper,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: border,
            borderRadius: 8,
            fontVariant: ["tabular-nums"],
          }}
        />
        {valid && (
          <Row
            adapt
            accessibilityLiveRegion="polite"
            style={{ flexWrap: "wrap" }}
          >
            <Small color={ink}>Расхождение</Small>
            <T b color={difference ? rust : good}>
              {(difference > 0 ? "+" : "") + money(difference)}
            </T>
          </Row>
        )}
      </Surface>
      <Problem
        message={pending ? "Сначала проверьте ожидающий платёж." : error}
      />
      {saved ? (
        <View
          style={{ minHeight: 57, marginTop: 12, justifyContent: "center" }}
        >
          <T center b color={good} accessibilityRole="alert">
            Сверка сохранена
          </T>
        </View>
      ) : (
        <Button
          disabled={!valid}
          onPress={save}
          style={{ marginTop: 12, borderRadius: 8, minHeight: 57 }}
        >
          Сохранить сверку
        </Button>
      )}
      <DaySummary r={r} showDebt={iso === day} />
      {!!past.length && (
        <T b size={19} accessibilityRole="header" style={{ marginTop: 20 }}>
          Сохранённые сверки
        </T>
      )}
      {past.map((o) => (
        <View key={o.key} style={S.line}>
          <T b>
            {o.actor} · {date(o.date, true)}
          </T>
          <Small>{o.reason}</Small>
        </View>
      ))}
    </Page>
  );
}
