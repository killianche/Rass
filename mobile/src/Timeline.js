import React, { useState } from "react";
import { Switch, View, useWindowDimensions } from "react-native";
import { ChevronRight } from "lucide-react-native";
import {
  T,
  Small,
  Tap,
  Link,
  Button,
  Page,
  Bar,
  Heading,
  Row,
  Pair,
  Field,
  Sheet,
  useStore,
  night,
  paper,
  white,
  gold,
  good,
  border,
  soft,
  dim,
  rust,
  ink,
  sub,
  flex,
  styles,
  counted,
} from "./ui";
import { useFormKeyboard } from "./FormKeyboard";
import { Input, Toggle } from "./Controls";
import { sale, Problem } from "./SaleUI";
import { day, date, money, summary, key } from "./store.mjs";
import { dealHistory } from "./lifecycle.mjs";
import { submitCommand } from "./commands.mjs";
import { taskFor } from "./workday.mjs";
import { demoNetwork, premium, networkExample } from "./timeline.mjs";

const shortDate = (iso, year = day.slice(0, 4) !== iso.slice(0, 4)) =>
  new Date(iso + "T12:00:00Z")
    .toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
      ...(year ? { year: "2-digit" } : {}),
    })
    .replace(/\s+г\.$/, "");
const surface = {
  backgroundColor: "#272829",
  padding: 16,
  borderRadius: 16,
  gap: 10,
  marginVertical: 8,
};
export function Trail({ rows, dark = false }) {
  return (
    <View>
      {rows.map(([when, label, value, accent, filled, statusColor], i) => {
        const last = i === rows.length - 1,
          color = accent ? (dark ? gold : rust) : dark ? white : ink;
        const marker = statusColor || (filled ? rust : color);
        const solid = filled ?? last;
        return (
          <View
            key={i}
            style={{ flexDirection: "row", gap: 10, alignItems: "stretch" }}
          >
            <View
              style={{
                width: 8,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  position: "absolute",
                  top: i ? 0 : "50%",
                  bottom: last ? "50%" : 0,
                  width: 1,
                  backgroundColor: dark ? "#525354" : "#d6d4cd",
                }}
              />
              <View
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                  borderWidth: 1,
                  borderColor: filled || accent ? marker : dark ? dim : sub,
                  backgroundColor: solid ? marker : dark ? night : paper,
                }}
              />
            </View>
            <Row adapt style={{ flex: 1, paddingVertical: 7, gap: 5 }}>
              {!!when && (
                <T
                  b={!!statusColor}
                  color={statusColor || (dark ? dim : sub)}
                  size={13}
                  style={{ minWidth: 75 }}
                >
                  {when}
                </T>
              )}
              <T
                size={14}
                style={{ flexGrow: 1, flexShrink: 1 }}
                b={!!statusColor}
                color={statusColor || (dark ? white : ink)}
              >
                {label}
              </T>
              {!!value && (
                <T b color={statusColor || color} size={15}>
                  {value}
                </T>
              )}
            </Row>
          </View>
        );
      })}
    </View>
  );
}
function Moments({ p, deal }) {
  const rows = [];
  if (p.last) rows.push([p.last.date, "Платёж", money(p.last.value)]);
  if (p.first) {
    const days = (Date.parse(day) - Date.parse(p.first)) / 86400000;
    rows.push([p.first, "Просрочка", counted(days, "день", "дня", "дней")]);
  } else if (deal) rows.push([deal.start, "Оформлено", money(deal.total)]);
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  return (
    <Trail
      dark={!deal}
      rows={[
        ...rows.map(([d, ...r]) => [shortDate(d), ...r]),
        [
          "Сегодня",
          p.late || !deal ? "Просрочено" : p.rest ? "Остаток" : "Внесено",
          money(!deal ? p.late : p.late || p.rest || p.paid),
          !!p.late,
        ],
      ]}
    />
  );
}
const filterLabel = "Только платежи и просрочки";
const promiseColor = "#3d5672";

function credited(x) {
  return (
    (x.receiptKey != null || x.type === "Платежи") &&
    x.value > 0 &&
    !x.superseded &&
    !x.voided
  );
}

function historyDate(iso) {
  return date(iso, iso.slice(0, 4) !== day.slice(0, 4));
}

function conversationText(entry) {
  const title = entry.followUp?.kind;
  if (!title) return entry.note;
  if (entry.note === title) return "";
  return entry.note?.startsWith(title + " · ")
    ? entry.note.slice(title.length + 3)
    : entry.note;
}

function promiseTitle(task) {
  return "Обещал заплатить " + historyDate(task.date);
}

function PromiseDetails({ task, entry, clock }) {
  const { width } = useWindowDimensions();
  const note = entry ? conversationText(entry) : task.note;
  const missed = task.date < day;
  const conversation = [
    entry?.actor,
    task.since &&
      "Разговор " +
        historyDate(task.since) +
        (entry?.loggedAt ? " в " + clock.format(entry.loggedAt) : ""),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <View style={{ paddingVertical: 14, gap: 6 }} accessible>
      <T
        b
        color={promiseColor}
        size={width < 366 ? 15 : 17}
        accessibilityRole="header"
      >
        {promiseTitle(task)}
      </T>
      <T b size={23}>
        {money(task.amount)}
      </T>
      {task.left < task.amount && (
        <T b size={14}>
          Осталось по обещанию · {money(task.left)}
        </T>
      )}
      {!!note && (
        <T size={14} style={{ lineHeight: 20 }}>
          {note}
        </T>
      )}
      {!!conversation && <Small size={13}>{conversation}</Small>}
      {(missed || !!task.time) && (
        <View
          style={{
            borderTopWidth: 1,
            borderColor: border,
            marginTop: 5,
            paddingTop: 11,
          }}
        >
          <T b size={14} color={missed ? rust : promiseColor}>
            {missed
              ? "Срок обещания прошёл"
              : "Проверить оплату в " + task.time}
          </T>
        </View>
      )}
    </View>
  );
}

function delayStatus(n, days) {
  return {
    count: counted(n, "просрочка", "просрочки", "просрочек"),
    duration: counted(days, "день", "дня", "дней"),
  };
}

function HistoryStatus({ open, task, entry, clock, openSchedule }) {
  if (!open.length && !task) return null;
  const days = open.reduce((max, x) => Math.max(max, x.delayDays), 0);
  const { count, duration } = delayStatus(open.length, days);
  return (
    <View
      style={
        task && {
          paddingHorizontal: 15,
          marginBottom: 6,
          borderWidth: 1,
          borderColor: border,
          borderRadius: 14,
          backgroundColor: "#fff",
        }
      }
    >
      {open.length > 0 && (
        <Tap
          onPress={openSchedule}
          label={"Сегодня, " + count + ", с первой просрочки " + duration}
          accessibilityHint="Открыть график платежей"
          style={task && styles.line}
        >
          <Row style={{ gap: 10, paddingVertical: 10, flexWrap: "wrap" }}>
            <T b color={rust} size={13}>
              Сегодня
            </T>
            <View
              style={{
                width: 3,
                borderRadius: 2,
                height: 17,
                backgroundColor: rust,
              }}
            />
            <Row
              style={{ flexGrow: 1, flexShrink: 1, flexWrap: "wrap", gap: 4 }}
            >
              <T b color={rust} size={14}>
                {count}
              </T>
              <T b color={rust} size={15}>
                {duration}
              </T>
            </Row>
          </Row>
        </Tap>
      )}
      {!!task && <PromiseDetails task={task} entry={entry} clock={clock} />}
    </View>
  );
}

function FollowUp({ task }) {
  if (!task.date) return null;
  if (task.amount)
    return (
      <T b size={13} color={promiseColor}>
        {money(task.amount)}
        {task.time ? " · Напоминание в " + task.time : ""}
      </T>
    );
  const call = task.kind === "Перезвонить" || task.kind === "Не дозвонились";
  return (
    <Small size={13}>
      {call ? "Звонок" : "Напоминание"} · {historyDate(task.date)}
      {task.time ? " в " + task.time : ""}
    </Small>
  );
}

function HistoryRow({
  x,
  d,
  navigation,
  openSchedule,
  clock,
  first,
  last,
  onlyPayments,
  stack,
}) {
  const [expanded, setExpanded] = useState(false);
  const task = x.followUp;
  const conversation = !!x.note && !task?.amount;
  const showDetails = !conversation || expanded;
  const delay = x.delayDays != null;
  const open = delay && !x.settled;
  const inactive = x.superseded || x.voided;
  const color = credited(x)
    ? good
    : open
      ? rust
      : task?.amount
        ? promiseColor
        : "#a0a5a8";
  const time = x.loggedAt ? clock.format(x.loggedAt) : "";
  const meta = [
    x.type === "Продажи" && !d.deposit && "Первый платёж " + money(0),
    x.method,
    !x.note && x.actor,
    x.actual && x.actual !== x.date && "Получено " + date(x.actual, true),
  ]
    .filter(Boolean)
    .join(" · ");
  const title =
    task?.amount && task.date
      ? promiseTitle(task)
      : task?.kind || (x.type === "Продажи" ? "Договор" : x.title);
  const detail = conversationText(x);
  let onPress, hint;
  if (conversation) {
    onPress = () => setExpanded((old) => !old);
    hint = expanded ? "Свернуть разговор" : "Подробности разговора";
  } else if (delay) {
    onPress = openSchedule;
    hint = "Открыть график платежей";
  } else if (x.receiptKey) {
    onPress = () =>
      navigation.push("ReceiptDetail", { id: d.id, edit: x.receiptKey });
    hint = "Детали платежа";
  } else if (!x.note) {
    onPress = () =>
      navigation.push("Operation", { entry: x, fromHistory: true });
    hint = "Детали операции";
  }
  const Item = onPress ? Tap : View;
  const stamp = (
    <View
      style={
        stack
          ? { flexDirection: "row", gap: 6 }
          : { width: 62, gap: 3, paddingTop: 12 }
      }
    >
      <T b size={13}>
        {x.date ? shortDate(x.date) : "Без даты"}
      </T>
      {!!time && <Small size={12}>{time}</Small>}
    </View>
  );
  return (
    <Item
      onPress={onPress}
      accessible
      accessibilityState={conversation ? { expanded } : undefined}
      accessibilityHint={hint}
    >
      <View style={{ flexDirection: "row" }}>
        {!stack && stamp}
        <View
          style={{
            width: 3,
            marginLeft: stack ? 0 : 7,
            marginRight: 13,
            alignItems: "center",
          }}
        >
          {!(first && last) && (
            <View
              style={{
                position: "absolute",
                top: first ? 12 : 0,
                bottom: last ? undefined : 0,
                height: last ? 18 : undefined,
                width: 1,
                backgroundColor: border,
              }}
            />
          )}
          <View
            style={{
              width: 3,
              height: 17,
              marginTop: 12,
              borderRadius: 2,
              backgroundColor: color,
            }}
          />
        </View>
        <View
          style={[
            flex,
            { minHeight: 48, paddingVertical: 10, gap: 4 },
            !last && styles.line,
          ]}
        >
          {stack && stamp}
          <Row style={{ flexWrap: "wrap", gap: 4 }}>
            <T b size={14} color={open ? rust : ink} style={{ flexGrow: 1 }}>
              {title}
            </T>
            {!!x.note && showDetails && !!x.actor && (
              <Small size={13}>{x.actor}</Small>
            )}
            {(x.value != null || !!onPress) && (
              <Row style={{ gap: 3 }}>
                {x.value != null && !x.settled && (
                  <T
                    b
                    size={16}
                    color={
                      inactive ? sub : open ? rust : credited(x) ? good : ink
                    }
                    style={inactive && { textDecorationLine: "line-through" }}
                  >
                    {money(x.value)}
                  </T>
                )}
                {!!onPress && (
                  <ChevronRight
                    size={14}
                    color={sub}
                    style={
                      expanded
                        ? { transform: [{ rotate: "90deg" }] }
                        : undefined
                    }
                  />
                )}
              </Row>
            )}
          </Row>
          {delay && x.settled && (
            <Small size={13}>Погашено {historyDate(x.completed)}</Small>
          )}
          {!!meta && <Small size={13}>{meta}</Small>}
          {x.delays?.map((late) => (
            <Small key={late.key} size={13}>
              Срок {historyDate(late.date)} · Задержка{" "}
              {counted(late.delayDays, "день", "дня", "дней")}
            </Small>
          ))}
          {!!detail &&
            (conversation && !expanded ? (
              <Small size={13} numberOfLines={2}>
                {detail}
              </Small>
            ) : (
              <View
                style={{
                  backgroundColor: soft,
                  borderRadius: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                }}
              >
                <T size={14}>{detail}</T>
              </View>
            ))}
          {showDetails && !!task && <FollowUp task={task} />}
          {!onlyPayments && !!x.reason && <Small size={13}>{x.reason}</Small>}
          {x.superseded && <Small size={13}>Запись изменена</Small>}
        </View>
      </View>
    </Item>
  );
}

export function History({ d, schedule, navigation, openSchedule }) {
  const { db } = useStore();
  const { width, fontScale } = useWindowDimensions();
  const [onlyPayments, setOnlyPayments] = useState(false);
  const all = React.useMemo(
    () => dealHistory(db, d, schedule),
    [db, d, schedule],
  );
  const active = !onlyPayments && d.task?.amount ? taskFor(d) : null;
  const task = active?.date && !active.done ? active : null;
  const entry = task && all.find((x) => x.note && x.key === task.key);
  const open = all.filter((x) => x.delayDays != null && !x.settled);
  const rows = onlyPayments
    ? all.filter((x) => credited(x) || x.delayDays != null)
    : all.filter((x) => x !== entry);
  const clock = React.useMemo(
    () =>
      new Intl.DateTimeFormat("ru-RU", {
        timeZone: db.shop?.timeZone || "Europe/Moscow",
        hour: "2-digit",
        minute: "2-digit",
      }),
    [db.shop?.timeZone],
  );
  return (
    <View style={{ marginTop: 4 }}>
      <Row line={!task} style={{ minHeight: 52, marginBottom: 4 }}>
        <Tap
          style={flex}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          onPress={() => setOnlyPayments((old) => !old)}
        >
          <T b size={14}>
            {filterLabel}
          </T>
        </Tap>
        <Switch
          accessibilityLabel={filterLabel}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          trackColor={{ true: good }}
          value={onlyPayments}
          onValueChange={setOnlyPayments}
        />
      </Row>
      <HistoryStatus
        open={open}
        task={task}
        entry={entry}
        clock={clock}
        openSchedule={openSchedule}
      />
      {!!task && (
        <Small b size={13} style={{ marginTop: 8 }}>
          {entry === all[0] ? "Ранее" : "События по договору"}
        </Small>
      )}
      {!rows.length && (
        <Small style={{ paddingVertical: 16 }} accessibilityLiveRegion="polite">
          Платежей и просрочек пока нет
        </Small>
      )}
      {rows.map((x, i) => (
        <HistoryRow
          key={x.key || x.title + i}
          x={x}
          d={d}
          navigation={navigation}
          openSchedule={openSchedule}
          clock={clock}
          first={i === 0}
          last={i === rows.length - 1}
          onlyPayments={onlyPayments}
          stack={width / fontScale < 310}
        />
      ))}
    </View>
  );
}

function summaryLabel({ title, when, details }) {
  return [
    title,
    when && date(when, true),
    ...details.map(([label, value]) => label + " " + value),
  ]
    .filter(Boolean)
    .join(". ");
}

function ScheduleSummary(props) {
  const { title, when, details, color = ink, nested = false } = props;
  return (
    <View
      accessible={!nested}
      accessibilityLabel={nested ? undefined : summaryLabel(props)}
      style={{
        backgroundColor: "#f3f3f4",
        padding: 16,
        borderRadius: 12,
        marginVertical: nested ? 0 : 12,
        gap: 6,
      }}
    >
      <Row adapt style={{ flexWrap: "wrap", gap: 4 }}>
        <T b color={color}>
          {title}
        </T>
        {!!when && <T b>{date(when, true)}</T>}
      </Row>
      {details.map(([label, value, tone]) => (
        <Row key={label} adapt style={{ flexWrap: "wrap", gap: 4 }}>
          <Small color={tone || sub}>{label}</Small>
          <Small b color={tone || ink}>
            {value}
          </Small>
        </Row>
      ))}
    </View>
  );
}

function openingInfo(deal, nested = false) {
  const details = [["Сумма договора", money(deal.originalTotal ?? deal.total)]];
  if (!nested || deal.deposit)
    details.push(["Первый платёж", money(deal.deposit)]);
  return { title: "Оформлено", when: deal.start, details };
}

export function ContractOpening({ deal }) {
  return <ScheduleSummary {...openingInfo(deal)} />;
}

export function ScheduleResult({ deal, s }) {
  const returned = deal.returned;
  if (returned) {
    const voided = returned.kind === "void";
    const details = voided
      ? [["Исключено из итогов", money(returned.received)]]
      : [["Возвращено", money(returned.paid)]];
    if (!voided && returned.received > returned.paid)
      details.push(["Удержано", money(returned.received - returned.paid)]);
    return (
      <ScheduleSummary
        title={returned.title || "Товар возвращён"}
        when={returned.date}
        details={details}
      />
    );
  }

  const last = s.rows.at(-1);
  const details = [["Внесено", money(s.paid)]];
  if (s.rest) {
    details.push(["Осталось", money(s.rest)]);
    if (s.late) details.push(["Из них просрочено", money(s.late), rust]);
    return (
      <ScheduleSummary
        title="Окончание по графику"
        when={last?.date}
        details={details}
      />
    );
  }

  // A price change can close a contract with no scheduled payments left.
  const closed = deal.priceChange?.date ?? last?.completed;
  if (!deal.priceChange && last?.completed) {
    const delta = (Date.parse(closed) - Date.parse(last.date)) / 86400000;
    const days = counted(Math.abs(delta), "день", "дня", "дней");
    const timing =
      delta === 0
        ? "В срок"
        : (delta < 0 ? "Досрочно на " : "С задержкой на ") + days;
    details.unshift(["Результат", timing, delta > 0 ? rust : good]);
  }
  return (
    <ScheduleSummary
      title={
        deal.priceChange ? "Закрыта после изменения цены" : "Рассрочка погашена"
      }
      when={closed}
      details={details}
      color={good}
    />
  );
}

// Keep the scheduled dates independent of the customer's commitment.
function contractRows(deal, s) {
  const rows = [];
  let last;
  for (const e of deal.events) {
    if (
      e.value > 0 &&
      e.date &&
      (!last ||
        e.date > last.date ||
        (e.date === last.date && (e.loggedAt ?? 0) > (last.loggedAt ?? 0)))
    )
      last = e;
  }
  if (last)
    rows.push({ date: last.date, label: "Оплачено", value: money(last.value) });
  const [first] = s.overdue;
  if (first) {
    const n = s.overdue.length;
    rows.push({
      date: first.date,
      label:
        n > 1
          ? "Пропущено " + counted(n, "платёж", "платежа", "платежей")
          : first.rest < first.value
            ? "Недоплата"
            : "Пропущен платёж",
      value: money(s.late),
      accent: true,
    });
  }
  const promise = deal.task?.amount ? taskFor(deal) : null;
  if (promise?.date && promise.since && !promise.done) {
    const missed = promise.date < day;
    rows.push({
      date: promise.since,
      label: missed ? "Срок обещания прошёл" : "Обещал оплатить",
      value: miniDate(promise.date),
      spokenValue: date(promise.date, true),
      accent: missed,
      promise: true,
    });
  }
  const next = s.rows.find((r) => r.rest && r.date >= day);
  if (first) {
    const days = (Date.parse(day) - Date.parse(first.date)) / 86400000;
    const { count, duration } = delayStatus(s.overdue.length, days);
    rows.push({
      date: day,
      label: count,
      value: duration,
      spokenValue: "с первой просрочки " + duration,
      statusColor: rust,
    });
  } else if (next?.date !== day) {
    rows.push({
      date: day,
      label: s.rest ? "Без просрочек" : "Долг погашен",
      statusColor: good,
    });
  }
  if (next)
    rows.push({
      date: next.date,
      label: next.date === day ? "К оплате" : "Следующий платёж",
      value: money(next.rest),
      statusColor: next.date === day ? ink : undefined,
    });
  return {
    showOpening: !last,
    rows: rows.sort((a, b) => a.date.localeCompare(b.date)),
  };
}

function miniDate(iso) {
  if (iso === day) return "Сегодня";
  return shortDate(
    iso,
    Math.abs(Date.parse(iso) - Date.parse(day)) >= 365 * 86400000,
  );
}

export function DealTimeline({ deal, s, open, review }) {
  const { showOpening, rows } = contractRows(deal, s);
  const opening = showOpening ? openingInfo(deal, true) : null;
  const marked = !!deal.stop && !!s.late;
  return (
    <>
      <Tap
        onPress={open}
        label={
          "По договору. " +
          (opening ? summaryLabel(opening) + ". " : "") +
          rows
            .map((r) =>
              [
                r.date === day ? "Сегодня" : date(r.date, true),
                r.label,
                r.spokenValue || r.value,
              ]
                .filter(Boolean)
                .join(", "),
            )
            .join(". ")
        }
        accessibilityHint="Открыть график платежей"
        style={[styles.line, { paddingVertical: 8, marginVertical: 6, gap: 7 }]}
      >
        <Row adapt>
          <T b>По договору</T>
          <T b size={15} color={rust}>
            График
          </T>
        </Row>
        {opening && <ScheduleSummary {...opening} nested />}
        <Trail
          rows={rows.map((r) => [
            miniDate(r.date),
            r.label,
            r.value,
            r.accent,
            !!(r.accent || r.promise || r.statusColor),
            r.statusColor,
          ])}
        />
      </Tap>
      {marked && (
        <Tap onPress={review} style={styles.line}>
          <Row>
            <T b color={rust}>
              {deal.stop.check
                ? "Платёж получен · Проверить отметку"
                : "Платежи прекращены"}
            </T>
            <ChevronRight size={16} color={sub} />
          </Row>
        </Tap>
      )}
    </>
  );
}
export function StopPayments({ navigation, route }) {
  const { db, commit } = useStore(),
    id = route.params.id,
    d = db.deals.find((x) => x.id === id),
    stop = d?.stop;
  const [reason, set] = useState(
      stop?.check ? "Клиент возобновил платежи" : "",
    ),
    [ok, confirm] = useState(false),
    [error, issue] = useState("");
  if (db.member || !d || !summary(d).late)
    return (
      <Page>
        <Bar back="Рассрочка" />
        <T>Нет доступной просрочки</T>
      </Page>
    );
  const s = summary(d);
  function save(action) {
    try {
      submitCommand(
        commit,
        "stop",
        {
          id,
          action,
          reason: action === "keep" ? "Проверено после платежа" : reason.trim(),
          confirmed: ok,
        },
        () => navigation.goBack(),
      );
    } catch (e) {
      issue(e.message);
    }
  }
  return (
    <Page>
      <Bar back="Рассрочка" />
      <Heading size={30}>
        {stop ? "Снять отметку?" : "Прекращение платежей"}
      </Heading>
      <T b>
        {d.client} · {d.name}
      </T>
      <Pair label="Остаток" value={money(s.rest)} />
      <Pair label="Просрочено" value={money(s.late)} />
      <Moments p={premium([d])} deal={d} />
      {!!stop && (
        <>
          <T b style={sale.gap}>
            Платежи прекращены · {date(stop.date, true)}
          </T>
          <Small>{stop.reason}</Small>
        </>
      )}
      <Input
        label={stop ? "Причина снятия" : "Причина"}
        value={reason}
        set={set}
        multiline
        maxLength={500}
      />
      <Small style={sale.gap}>
        Отметка видна только владельцу магазина. Долг и балл сохранятся.
      </Small>
      <Toggle label="Платежи проверены" value={ok} set={confirm} />
      <Problem message={error} />
      <Button
        style={sale.gap}
        disabled={!ok || !reason.trim()}
        onPress={() => save(stop ? "remove" : "mark")}
      >
        {stop ? "Снять отметку" : "Отметить прекращение платежей"}
      </Button>
      {stop?.check && (
        <Link disabled={!ok} onPress={() => save("keep")}>
          Оставить отметку
        </Link>
      )}
    </Page>
  );
}
export function Stopped({ navigation }) {
  const { db } = useStore();
  const list = db.deals.filter((d) => d.stop && summary(d).late);
  return (
    <Page>
      <Bar back="Отчёты" />
      <Heading size={28}>Платежи прекращены</Heading>
      <Small>Уже учтено в долге клиентов</Small>
      {!list.length && <T style={sale.gap}>Нет отмеченных рассрочек</T>}
      {list.map((d) => (
        <Tap
          style={sale.line}
          key={d.id}
          onPress={() => navigation.push("Deal", { id: d.id })}
        >
          <Row adapt>
            <T b>
              {d.client} · {d.name}
            </T>
            <T b>{money(summary(d).rest)}</T>
          </Row>
          <Moments p={premium([d])} deal={d} />
        </Tap>
      ))}
    </Page>
  );
}
const tones = ["#89d4b9", "#eac36b", "#ee8984"];
const levels = [
  ["Риск", "0–49", tones[2]],
  ["Осторожно", "50–74", tones[1]],
  ["Надёжный", "75–99", tones[0]],
  ["Безупречный", "100", gold],
];
function Badge({ p, open }) {
  const points = [p.good, p.bad, p.overdue];
  const Wrap = open ? Tap : View;
  return (
    <Wrap style={surface} onPress={open}>
      <Row adapt>
        <T b size={14} color={white}>
          Балл за оплату в срок
        </T>
        <Small color={dim}>Демо</Small>
        {open && (
          <T b color={gold} size={14}>
            Расчёт
          </T>
        )}
      </Row>
      <Row adapt>
        <View style={{ flexShrink: 1 }}>
          <T b color={white} size={40}>
            {p.score ?? "—"}
            <T size={16} color={dim}>
              {" "}
              / 100
            </T>
          </T>
          <T color={white} size={14}>
            {p.count
              ? p.good + " из " + p.count + " в срок"
              : "Нет данных для оценки"}
          </T>
        </View>
        {!!p.count && (
          <View
            accessible={false}
            style={{
              width: 132,
              gap: 4,
              flexDirection: "row",
              flexWrap: "wrap",
            }}
          >
            {Array.from({ length: Math.min(36, p.count) }, (_, i) => {
              const n = (i * p.count) / Math.min(36, p.count);
              return (
                <View
                  key={i}
                  style={{
                    width: 18,
                    height: 8,
                    borderRadius: 3,
                    backgroundColor:
                      tones[n < p.good ? 0 : n < p.good + p.bad ? 1 : 2],
                  }}
                />
              );
            })}
          </View>
        )}
      </Row>
      <Row
        style={{
          flexWrap: "wrap",
          borderTopWidth: 1,
          borderColor: "#454547",
          paddingTop: 10,
        }}
      >
        {["в срок", "позже", "просрочено"].map((text, i) => (
          <T key={text} size={13} color={tones[i]}>
            {points[i]} {text}
          </T>
        ))}
      </Row>
      {!!p.missed && (
        <Small color={dim}>Пропущено до изменения условий · {p.missed}</Small>
      )}
    </Wrap>
  );
}
function Network({ p, all, open }) {
  return (
    <>
      <Row adapt style={sale.gap}>
        <T title color={white} size={23}>
          {all ? "Все магазины" : "Наш магазин"}
        </T>
        <Small color={dim}>{date(day, true)}</Small>
      </Row>
      <Row
        adapt
        style={{
          paddingBottom: 12,
          marginBottom: 8,
          borderBottomWidth: 1,
          borderColor: "#444",
        }}
      >
        <Small color={dim}>Остаток</Small>
        <T b color={white} size={30}>
          {money(p.rest)}
        </T>
      </Row>
      <Moments p={p} />
      <Badge p={p} open={() => open("score")} />
      <Tap style={surface} onPress={() => open("history")}>
        <Row>
          <T b color={gold}>
            Рассрочки · {p.rows.length}
          </T>
          <ChevronRight color={gold} size={18} />
        </Row>
        <Small color={dim}>
          {p.active} в работе · {p.rows.length - p.active} закрыто
        </Small>
      </Tap>
      <Link color={gold} onPress={() => open("receipts")}>
        История платежей
      </Link>
    </>
  );
}
export function Premium({ navigation, id }) {
  const { db, remote, commit } = useStore();
  const client = db.clients.find((c) => c.id === id);
  const tag = client?.demoPassport;
  const [shared, receive] = useState(null);
  const history = shared?.db === db && shared.id === id ? shared.history : null;
  const all = !!history || !!(!remote && tag);
  const p =
    history ??
    (all
      ? localNetwork(db, commit, tag)
      : premium(db.deals.filter((d) => d.clientId === id)));
  return (
    <>
      <Network
        p={p}
        all={all}
        open={(mode) =>
          navigation.push("PremiumDetail", { id, mode, all, history })
        }
      />
      {remote && client?.shareDemo && (
        <Link
          color={gold}
          onPress={() =>
            commit.premium(id, ({ history }) => receive({ db, id, history }))
          }
        >
          {history ? "Обновить учебную сеть" : "Сводка по учебной сети"}
        </Link>
      )}
      {!remote && (
        <Link
          color={gold}
          onPress={() =>
            navigation.push("PremiumDetail", { id, example: true })
          }
        >
          Пример по сети
        </Link>
      )}
    </>
  );
}
export function PremiumDetail({ navigation, route }) {
  const { db, remote, commit } = useStore(),
    { id, example, mode, history, pick, estimate, all } = route.params;
  const [paid, setPaid] = useState(0);
  const client = db.clients.find((c) => c.id === id && !c.archivedAt);
  if (
    (!client && !(route.params.trainingMatch && !db.member && history)) ||
    (example && remote) ||
    (db.member && (!db.member.rights.includes("sales") || !history))
  )
    return (
      <Page>
        <Bar back="Клиенты" />
        <T>Данные недоступны</T>
      </Page>
    );
  const list = example
    ? networkExample()
    : db.deals.filter((d) => d.clientId === id);
  const extra = route.params.paid ?? paid;
  if (example && extra) list[0].events.unshift({ date: day, value: extra });
  const p =
    history ??
    (all && !remote && client.demoPassport
      ? localNetwork(db, commit, client.demoPassport)
      : premium(list));
  const active =
    p.score == null
      ? -1
      : p.score < 50
        ? 0
        : p.score < 75
          ? 1
          : p.score < 100
            ? 2
            : 3;
  return (
    <Page dark bg={night}>
      <Bar dark back={mode ? "Премиум" : "Клиенты"}>
        <Small color={dim}>
          {example ? "Учебный пример" : (client?.name ?? "Учебная сеть")}
        </Small>
      </Bar>
      {!mode ? (
        <>
          <Network
            p={p}
            all={example || all}
            open={(mode) =>
              navigation.push("PremiumDetail", { ...route.params, mode, paid })
            }
          />
          {example && (
            <>
              <Small color={dim}>Учебные данные · без записи в магазин</Small>
              <Link
                color={gold}
                onPress={() =>
                  setPaid(paid === 0 ? 5000 : paid === 5000 ? 20000 : 0)
                }
              >
                {paid === 0
                  ? "Пример платежа 5 000 ₽"
                  : paid === 5000
                    ? "Погасить просрочку в примере"
                    : "Сначала"}
              </Link>
            </>
          )}
          {pick && (
            <Link
              color={gold}
              onPress={() =>
                navigation.push("StaffItems", { clientId: id, estimate })
              }
            >
              Выбрать клиента
            </Link>
          )}
        </>
      ) : mode === "score" ? (
        <>
          <Heading color={white}>Расчёт балла</Heading>
          <Badge p={p} />
          {!!p.count && (
            <Row adapt style={sale.gap}>
              <T color={white}>Доля в срок</T>
              <T b color={gold}>
                {p.good} ÷ {p.count} × 100 ≈ {p.score}
              </T>
            </Row>
          )}
          <Small color={dim}>
            Без первых платежей и будущих неоплаченных сроков.
          </Small>
          <Heading color={white} size={24}>
            Уровни балла
          </Heading>
          {levels.map(([text, range, tone], i) => (
            <Row
              key={text}
              adapt
              style={{
                padding: 12,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: active === i ? tone : "transparent",
              }}
            >
              <T color={tone}>
                {text}
                {active === i ? " ✓" : ""}
              </T>
              <Small color={dim}>{range}</Small>
            </Row>
          ))}
          <Small color={dim}>Демо · оценка по прошлым платежам.</Small>
        </>
      ) : (
        <>
          <Heading color={white}>
            {mode === "history" ? "Рассрочки" : "История платежей"}
          </Heading>
          <T color={white} b>
            {example || all ? "Все магазины" : "Наш магазин"}
          </T>
          {mode === "history" ? (
            <>
              <Trail
                dark
                rows={p.rows.map((r) => [
                  date(r.start, true),
                  r.rest ? "Остаток " + money(r.rest) : "Погашено",
                  money(r.total),
                ])}
              />
              {["Всего", "Внесено", "Остаток", "Из него просрочено"].map(
                (text, i) => (
                  <Row key={text} adapt style={{ paddingVertical: 8 }}>
                    <Small color={dim}>{text}</Small>
                    <T color={white} b>
                      {money([p.total, p.paid, p.rest, p.late][i])}
                    </T>
                  </Row>
                ),
              )}
            </>
          ) : p.receipts.length ? (
            <Trail
              dark
              rows={p.receipts.map((r) => [
                shortDate(r.date),
                r.initial ? "Первый платёж" : "Платёж",
                money(r.value),
              ])}
            />
          ) : (
            <Small color={dim}>Нет платежей</Small>
          )}
        </>
      )}
    </Page>
  );
}

export function selectBuyer(navigation, p, id) {
  if (p.review)
    return navigation.popTo("Review", { clientId: id }, { merge: true });
  if (p.product)
    return navigation.push("Checkout", { ...p.product, clientId: id });
  navigation.push("Catalog", { clientId: id });
}

// Neither the navigator nor a persisted draft gets the passport.
const checked = new WeakMap(),
  prefill = new WeakMap();
function transfer(db, digits) {
  const ticket = key();
  prefill.set(db, { ticket, digits, until: Date.now() + 60000 });
  return ticket;
}
export function transferred(db, ticket) {
  const value = prefill.get(db);
  return value?.ticket === ticket && value?.until > Date.now()
    ? value.digits
    : "";
}
export function confirmPassport(db, id) {
  checked.set(db, { id, until: Date.now() + 14 * 60000 });
}
export function needsPassport(db, id) {
  const proof = checked.get(db);
  return (
    db.shop?.passportRequired && !(proof?.id === id && proof.until > Date.now())
  );
}
const passportLabel = "Паспорт · серия и номер";
export function PassportFields({ digits, set, masked = false, input }) {
  return (
    <View style={{ marginVertical: 12 }}>
      <Small style={{ marginBottom: 6 }}>{passportLabel}</Small>
      <Field
        {...input}
        label={passportLabel}
        placeholder={masked ? "Другой паспорт" : "0000 000000"}
        value={digits.replace(/^(\d{4})(\d+)/, "$1 $2")}
        set={(v) => set(v.replace(/\s/g, ""))}
        numeric
        autoCorrect={false}
        autoComplete="off"
        importantForAutofill="no"
      />
    </View>
  );
}
export function passportError(digits, remote) {
  if (!/^\d{10}$/.test(digits)) return "Серия — 4 цифры, номер — 6.";
  if (!remote && !digits.startsWith("0000"))
    return "В демоверсии используйте серию 0000.";
}
export async function demoTag(digits) {
  if (digits === "0000000001") return "sample-one";
  if (digits === "0000000002") return "sample-two";
  const crypto = require("expo-crypto");
  return crypto.digestStringAsync(
    crypto.CryptoDigestAlgorithm.SHA256,
    "demo:" + digits,
  );
}
function localNetwork(db, commit, tag) {
  return commit.demoNetwork?.(tag) ?? demoNetwork([db], tag);
}
async function lookup(db, commit, digits, done, msg) {
  checked.delete(db);
  const problem = passportError(digits, commit.remote);
  if (problem) return msg(problem);
  msg("");
  try {
    if (commit.remote) return await commit.passport(digits, done);
    const tag = await demoTag(digits);
    const client = db.clients.find(
      (c) => c.demoPassport === tag && !c.archivedAt,
    );
    const history = !db.member ? localNetwork(db, commit, tag) : null;
    done({
      id: client?.id,
      history: client || history?.rows.length ? history : null,
      all: !db.member,
    });
  } catch {
    msg("Поиск недоступен. Повторите попытку.");
  }
}
export function VerifyPassport({ buyer, show, close }) {
  const { db, commit } = useStore(),
    [digits, set] = useState(""),
    [error, msg] = useState("");
  const cancel = () => {
    set("");
    msg("");
    close();
  };
  return (
    <Sheet title="Сверка паспорта" show={show} close={cancel}>
      <T b>{buyer.name}</T>
      <PassportFields
        digits={digits}
        set={(v) => {
          set(v);
          msg("");
        }}
      />
      {!commit.remote && (
        <Small>Демо · серия 0000. Только вымышленные данные.</Small>
      )}
      <Problem message={error} />
      <Button
        style={sale.gap}
        onPress={() =>
          lookup(
            db,
            commit,
            digits,
            ({ id }) => {
              if (id !== buyer.id)
                return msg("Паспорт не совпадает. Проверьте серию и номер.");
              confirmPassport(db, id);
              cancel();
            },
            msg,
          )
        }
      >
        Сверить паспорт
      </Button>
      <Link onPress={cancel}>Назад</Link>
    </Sheet>
  );
}
export function PassportSearch({ navigation, route }) {
  const form = useFormKeyboard(1);
  const { db, commit } = useStore(),
    params = route.params ?? {};
  const [digits, set] = useState(""),
    [error, msg] = useState(""),
    [match, show] = useState(null);
  const result = match?.db === db ? match : null;
  const client = result?.id
    ? db.clients.find((c) => c.id === result.id && !c.archivedAt)
    : null;
  const p = result?.history;
  function find(input = digits) {
    return lookup(
      db,
      commit,
      input,
      ({ id, history, all }) => {
        if (id) confirmPassport(db, id);
        show({
          db,
          id,
          history:
            history ??
            (id && !db.member
              ? premium(db.deals.filter((d) => d.clientId === id))
              : null),
          all,
          last: input.slice(-4),
          ticket: id ? null : transfer(db, input),
        });
        set("");
      },
      msg,
    );
  }
  function open(mode) {
    if (client && !db.member && !mode && (!commit.remote || !result.all)) {
      navigation.push("ClientCard", {
        ...params,
        id: client.id,
        premium: true,
        search: true,
      });
      return;
    }
    navigation.push("PremiumDetail", {
      id: client?.id,
      mode,
      history: p,
      all: result.all,
      trainingMatch: !client,
    });
  }
  function choose() {
    if (db.member)
      navigation.push("StaffItems", {
        clientId: client.id,
        estimate: params.estimate,
      });
    else selectBuyer(navigation, params, client.id);
  }
  React.useEffect(() => {
    if (
      process.env.EXPO_PUBLIC_SCREENSHOTS === "1" &&
      params.preview &&
      !commit.remote &&
      !db.member
    )
      find("000000000" + params.preview);
  }, []);
  return (
    <Page form={form}>
      <Bar back={params.back ?? (params.pick ? "Покупатель" : "Клиенты")} />
      <Heading size={30}>Поиск по паспорту</Heading>
      <Small>
        {db.member
          ? "Наш магазин"
          : commit.remote
            ? "Наш магазин и учебная сеть 0000"
            : "Все магазины"}{" "}
        · Точное совпадение
      </Small>
      <PassportFields
        digits={digits}
        input={{ ...form.input(0), autoFocus: !params.preview }}
        masked={!!result}
        set={(v) => {
          set(v);
          show(null);
          msg("");
          checked.delete(db);
          prefill.delete(db);
        }}
      />
      {!commit.remote && (
        <Small>Демо · серия 0000. Только вымышленные данные.</Small>
      )}
      <Problem message={error} />
      {!result ? (
        <Button
          style={sale.gap}
          onPress={() => {
            form.finish();
            return find();
          }}
        >
          Найти клиента
        </Button>
      ) : (
        <>
          <T b size={20} style={sale.gap}>
            {client?.name ?? (p ? "Найден в сети" : "Совпадений нет")}
          </T>
          <Small>
            Паспорт •• {result.last} ·{" "}
            {client
              ? "Наш клиент"
              : p
                ? "В вашем магазине впервые"
                : "Проверьте номер"}
          </Small>
          {p && (
            <>
              <Badge p={p} open={() => open("score")} />
              <Pair
                label={result.all ? "Остаток по сети" : "Остаток в магазине"}
                value={money(p.rest)}
              />
              <Pair label="Из него просрочено" value={money(p.late)} />
            </>
          )}
          <Row adapt>
            {p && <Link onPress={() => open()}>Открыть Премиум</Link>}
            {client && !db.member && (
              <Link
                onPress={() =>
                  navigation.push("ClientCard", {
                    ...params,
                    id: client.id,
                    search: true,
                  })
                }
              >
                Открыть карточку
              </Link>
            )}
          </Row>
          {client ? (
            <>
              {db.member && !p && <T>{client.phone}</T>}
              {params.pick && (
                <Button style={sale.gap} onPress={choose}>
                  Паспорт сверен · К товарам
                </Button>
              )}
            </>
          ) : (
            <>
              {(!db.member || db.member.rights.includes("clients")) && (
                <Button
                  style={sale.gap}
                  onPress={() =>
                    navigation.push("ClientForm", {
                      ...params,
                      staffPick: !!db.member && params.pick,
                      ticket: result.ticket,
                    })
                  }
                >
                  {p ? "Добавить клиента" : "Новый клиент"}
                </Button>
              )}
              {p && <Small>Контакты других магазинов скрыты.</Small>}
            </>
          )}
        </>
      )}
    </Page>
  );
}
