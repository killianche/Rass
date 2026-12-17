import { ChangeReview } from "./ChangeReview";
import { Trail } from "./Timeline";
import { submitCommand } from "./commands.mjs";
import React, { useState, useRef } from "react";
import { View } from "react-native";
import {
  CalendarDays,
  CalendarClock,
  RefreshCw,
  ReceiptText,
  Archive,
  ArrowLeftRight,
  PenLine,
  X,
} from "lucide-react-native";
import {
  Page,
  Sheet,
  Heading,
  Bar,
  Row,
  T,
  Small,
  Pair,
  Link,
  Button,
  Tap,
  SearchBox,
  flex,
  ink,
  rust,
  white,
  useStore,
} from "./ui";
import { sale, Choices, Problem, PickDate, Avatar } from "./SaleUI";
import { Toggle, Input, MenuRow } from "./Controls";
import {
  methods,
  day,
  date,
  money,
  dayAfterMonths,
  summary,
} from "./store.mjs";
import { shift } from "./workday.mjs";
import { lookup, shopInfo } from "./shops.mjs";
import {
  propose,
  limits,
  changeTitles,
  eligible,
  closing,
  journal,
} from "./lifecycle.mjs";

function Buyer({ d }) {
  const { db } = useStore();
  return (
    <Row style={sale.gap}>
      <Avatar client={db.clients.find((c) => c.id === d.clientId)} />
      <View style={flex}>
        <T b>{d.client}</T>
        <Small>
          {d.name} · № {d.id}
        </Small>
      </View>
    </Row>
  );
}
function Duo({ d }) {
  const s = summary(d);
  return (
    <Row adapt style={sale.block}>
      {[
        ["Остаток", s.rest],
        ["Из него просрочено", s.late],
      ].map(([l, v], i) => (
        <View key={l}>
          <Small>{l}</Small>
          <T b size={22} color={i && v ? rust : ink}>
            {money(v)}
          </T>
        </View>
      ))}
    </Row>
  );
}
export function Actions({ navigation, route }) {
  const { db, pending, pendingDeals } = useStore(),
    id = route.params.id,
    d = db.deals.find((x) => x.id === id);
  const go = (name, mode) => navigation.push(name, { id, mode });
  return (
    <Page>
      <Bar back="К договору">
        <Link onPress={() => go("Journal")}>Журнал</Link>
      </Bar>
      <Heading>Действия</Heading>
      <Buyer d={d} />
      <Duo d={d} />
      {d.refundRequest && (
        <Button onPress={() => go("Closure")}>
          Ожидается выдача · {money(d.refundRequest.value)}
        </Button>
      )}
      {!d.refundRequest && !d.returned && summary(d).rest > 0 && (
        <>
          {!!summary(d).late && !db.member && (
            <Link onPress={() => go("StopPayments")}>
              {d.stop ? "Проверить отметку" : "Отметить прекращение платежей"}
            </Link>
          )}
          <Small style={sale.label}>УСЛОВИЯ</Small>
          {pending?.dealId === id || pendingDeals?.includes(id) ? (
            <Link
              onPress={() =>
                navigation.push("PaymentCheck", { id: pending.dealId })
              }
            >
              Проверить ожидающий платёж
            </Link>
          ) : (
            <MenuRow
              title="Изменить цену"
              detail="Закрыть по фактически полученной сумме"
              icon={PenLine}
              onPress={() => go("Settlement")}
            />
          )}
          <MenuRow
            title="Перенести срок"
            detail="Изменить одну дату"
            icon={CalendarDays}
            onPress={() => go("Revision", "move")}
          />
          <MenuRow
            title="Дать отсрочку"
            detail="Сдвинуть все оставшиеся даты"
            icon={CalendarClock}
            onPress={() => go("Revision", "delay")}
          />
          <MenuRow
            title="Пересчитать график"
            detail="Новый срок или размер взноса"
            icon={RefreshCw}
            onPress={() => go("Revision", "count")}
          />
        </>
      )}
      {!d.returned && !d.refundRequest && (
        <>
          <Small style={sale.label}>УЧЁТ</Small>
          <MenuRow
            title="Исправить платёж"
            detail="Сумма, дата или другой договор"
            icon={ReceiptText}
            onPress={() => go("Receipts")}
          />
          <MenuRow
            title="Завершить договор"
            detail="Возврат, расторжение или ошибка"
            icon={Archive}
            onPress={() => go("Closure")}
          />
        </>
      )}
    </Page>
  );
}
function useCommit(navigation, d) {
  const { commit } = useStore(),
    saved = useRef(false),
    [error, set] = useState("");
  function apply(type, input, notice) {
    if (saved.current) return;
    try {
      submitCommand(commit, type, { id: d.id, input }, () => {
        saved.current = true;
        navigation.popTo("Deal", { id: d.id, notice }, { merge: true });
      });
    } catch (e) {
      set(e.message);
    }
  }
  return { apply, error };
}
const dealVersion = (d) =>
  JSON.stringify([
    d.id,
    d.clientId,
    d.total,
    d.returned,
    d.refundRequest,
    d.parts,
    d.dates,
    d.events.map((e) => e.key),
  ]);
export function Revision({ navigation, route }) {
  const { db } = useStore(),
    d = db.deals.find((x) => x.id === route.params.id);
  const rows = summary(d).rows;
  const [mode, select] = useState(route.params.mode),
    [index, choose] = useState(rows.findIndex((r) => r.rest)),
    [input, set] = useState("5"),
    [delay, months] = useState(1),
    [reason, why] = useState("");
  const move = mode === "move",
    defer = mode === "delay",
    bounds = limits(rows, index);
  const [first, pick] = useState(move ? bounds.min : dayAfterMonths(day, 1));
  const a = {
    mode,
    index,
    date: first,
    reason,
    value: defer ? delay : /^\d+$/.test(input) ? Number(input) : 0,
  };
  let result, error;
  try {
    result = propose(d, a);
  } catch (e) {
    error = e.message;
  }
  const next = move
    ? { date: first, rest: rows[index]?.rest }
    : result?.after.next;
  return (
    <Page>
      <Bar back="Действия" />
      <Heading>{changeTitles[mode]}</Heading>
      {rows
        .filter((r) => r.rest && r.value > r.rest)
        .map((r) => (
          <Small key={r.date}>
            Оплаченные {money(r.value - r.rest)} останутся на {date(r.date)}.
            Переносится только остаток {money(r.rest)}.
          </Small>
        ))}
      {defer && error && (
        <>
          <Small>
            При совпадении дат в коротком месяце сроки не объединяются.
          </Small>
          <Link
            onPress={() => {
              select("move");
              pick(bounds.min);
            }}
          >
            Выбрать дату вручную
          </Link>
        </>
      )}
      <Buyer d={d} />
      {move ? (
        <>
          <Small style={sale.label}>ВЫБЕРИТЕ ВЗНОС</Small>
          {rows.map(
            (r, i) =>
              r.rest > 0 && (
                <Tap
                  key={r.date}
                  style={sale.line}
                  accessibilityState={{ selected: index === i }}
                  onPress={() => {
                    choose(i);
                    pick(limits(rows, i).min);
                  }}
                >
                  <Row adapt>
                    <T b color={i === index ? rust : ink}>
                      {i === index ? "✓ " : ""}
                      {date(r.date, true)}
                    </T>
                    <T b>{money(r.rest)}</T>
                  </Row>
                  <Small>
                    {r.date < day
                      ? "Просрочен"
                      : r.rest < r.value
                        ? "Частично оплачен"
                        : "По графику"}
                  </Small>
                </Tap>
              ),
          )}
        </>
      ) : defer ? (
        <>
          <T style={sale.label}>Сдвинуть все оставшиеся даты</T>
          <Choices
            labels={["1 месяц", "2 месяца", "3 месяца"]}
            value={delay === 1 ? "1 месяц" : delay + " месяца"}
            set={(s) => months(parseInt(s, 10))}
          />
        </>
      ) : (
        <>
          <Small style={sale.label}>Как рассчитать</Small>
          <Choices
            labels={["По сроку", "По сумме"]}
            value={mode === "count" ? "По сроку" : "По сумме"}
            set={(s) => {
              select(s === "По сроку" ? "count" : "amount");
              set(s === "По сроку" ? "5" : "4000");
            }}
          />
          <Input
            label={mode === "count" ? "Количество месяцев" : "Сумма платежа, ₽"}
            numeric
            selectTextOnFocus
            value={input}
            set={set}
          />
        </>
      )}
      {!defer && (
        <>
          <Small style={sale.label}>
            {move ? "Новая дата" : "Первый новый платёж"}
          </Small>
          {move && bounds.max && bounds.max < bounds.min ? (
            <Small>Нет свободных дат. Выберите отсрочку или пересчёт.</Small>
          ) : (
            <PickDate
              label={move ? "Новая дата" : "Первый новый платёж"}
              value={first}
              set={pick}
              min={move ? bounds.min : shift(day, 1)}
              max={move ? bounds.max : undefined}
            />
          )}
        </>
      )}
      {result && next && (
        <View style={[sale.block, { backgroundColor: ink }]}>
          <Small color={white}>
            {move ? "Перенос на " : "Первый платёж · "}
            {date(next.date, true)}
          </Small>
          <T b size={30} color={white}>
            {money(next.rest)}
          </T>
          <Small color={white}>
            Взносов · {result.after.rows.filter((r) => r.rest).length} · Остаток{" "}
            {money(result.after.rest)}
          </Small>
        </View>
      )}
      <Problem message={error} />
      <Input
        label="Основание изменения"
        placeholder="Что согласовали с клиентом"
        multiline
        value={reason}
        set={why}
      />
      <Button
        disabled={!result || !reason.trim()}
        style={sale.gap}
        onPress={() =>
          navigation.push("Compare", { id: d.id, a, version: dealVersion(d) })
        }
      >
        Сверить изменения
      </Button>
      <Small>Цена договора и полученная сумма не изменятся.</Small>
    </Page>
  );
}
function Comparison({ a, b, index }) {
  const due = (s) => s.rows.filter((r) => r.rest);
  function detail(s) {
    const r =
      index != null ? s.rows.slice(index).find((row) => row.rest) : s.next;
    return [
      String(due(s).length),
      date(r.date, true),
      money(r.rest),
      money(s.late),
    ];
  }
  const from = detail(a),
    to = detail(b);
  return (
    <View style={sale.block}>
      <Row>
        <Small style={flex}>Показатель</Small>
        <Small style={flex}>Сейчас</Small>
        <Small style={flex}>После</Small>
      </Row>
      {["Взносов", "Срок взноса", "Сумма", "Просрочено"].map((l, i) => (
        <Row key={l} style={{ paddingVertical: 5 }}>
          <Small style={flex}>{l}</Small>
          <Small style={flex}>{from[i]}</Small>
          <T size={15} b style={flex}>
            {to[i]}
          </T>
        </Row>
      ))}
    </View>
  );
}
function PlanRows({ s, title }) {
  return (
    <>
      <Small style={sale.label}>{title}</Small>
      {s.rows
        .filter((r) => r.rest)
        .map((r) => (
          <Pair
            small
            key={r.date}
            label={date(r.date, true)}
            value={money(r.rest)}
          />
        ))}
    </>
  );
}
export function Compare({ navigation, route }) {
  const { db } = useStore(),
    { id, a, version } = route.params,
    d = db.deals.find((x) => x.id === id);
  const [confirmed, check] = useState(false),
    { apply, error } = useCommit(navigation, d);
  if (version !== dealVersion(d))
    return (
      <Page>
        <Bar back="Назад" />
        <Problem message="Договор изменился. Вернитесь к условиям." />
      </Page>
    );
  const { before, after } = propose(d, a);
  return (
    <Page>
      <Bar back="Назад" />
      <Heading>Проверка</Heading>
      <Buyer d={d} />
      <Comparison
        a={before}
        b={after}
        index={a.mode === "move" ? a.index : undefined}
      />
      <PlanRows s={after} title="ОСТАВШИЕСЯ ПЛАТЕЖИ" />
      <Pair label="Остаток без изменения" value={money(after.rest)} />
      <T style={sale.block}>{a.reason}</T>
      <Toggle
        label="Изменения согласованы с клиентом"
        value={confirmed}
        set={check}
      />
      <Problem message={error} />
      <Button
        style={sale.gap}
        disabled={!confirmed}
        onPress={() => apply("revise", { ...a, confirmed }, "График сохранён")}
      >
        Сохранить график
      </Button>
    </Page>
  );
}
export function Receipts({ navigation, route }) {
  const { db } = useStore(),
    d = db.deals.find((x) => x.id === route.params.id);
  const list = d.events
    .filter((e) => e.value)
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Page>
      <Bar back="Действия" />
      <Heading>Платежи</Heading>
      <Buyer d={d} />
      {list.map((e) => (
        <MenuRow
          key={e.key}
          icon={ReceiptText}
          title={money(e.value) + " · " + (e.method || "Наличные")}
          detail={date(e.date, true)}
          onPress={() =>
            navigation.push("Correction", { id: d.id, edit: e.key })
          }
        />
      ))}
      <Small style={sale.gap}>
        {!list.length ? "Записанных платежей пока нет. " : ""}Первый взнос
        входит в условия продажи и отдельно не переносится.
      </Small>
    </Page>
  );
}
export function Correction({ navigation, route }) {
  const { db } = useStore(),
    { id, edit } = route.params,
    d = db.deals.find((x) => x.id === id),
    e = d.events.find((x) => x.key === edit);
  return (
    <Page>
      <Bar back="Платежи" />
      <Heading>Исправление</Heading>
      <Buyer d={d} />
      {e?.value && !d.returned ? (
        <>
          <Pair label={date(e.date, true)} value={money(e.value)} b />
          <MenuRow
            title="Изменить запись"
            icon={PenLine}
            detail="Сумма, дата или способ"
            onPress={() => navigation.push("Payment", { id, edit })}
          />
          <MenuRow
            title="Другой договор"
            icon={ArrowLeftRight}
            detail="Перенести платёж"
            onPress={() => navigation.push("Destination", { id, edit })}
          />
          <MenuRow
            title="Отменить запись"
            icon={X}
            detail="Деньги не поступали"
            color={rust}
            onPress={() =>
              navigation.push("Payment", { id, edit, cancel: true })
            }
          />
          <Small style={sale.gap}>Исходная запись останется в журнале.</Small>
        </>
      ) : (
        <Small>Запись уже изменилась.</Small>
      )}
    </Page>
  );
}
export function Destination({ navigation, route }) {
  const { db } = useStore(),
    { id, edit } = route.params,
    d = db.deals.find((x) => x.id === id),
    e = d.events.find((x) => x.key === edit);
  const [q, set] = useState("");
  if (!e)
    return (
      <Page>
        <Bar back="Назад" />
        <Small>Платёж изменён</Small>
      </Page>
    );
  const list = lookup(db, q).deals.filter((x) => eligible(d, e, x));
  return (
    <Page>
      <Bar back="Назад" />
      <Heading>Куда зачислить</Heading>
      <Small style={sale.gap}>
        Платёж {money(e.value)} от {date(e.date, true)}. Показаны действовавшие
        на эту дату договоры с достаточным остатком.
      </Small>
      <SearchBox text={q} set={set} placeholder="Имя, товар или № договора" />
      {list.map((x) => (
        <MenuRow
          key={x.id}
          title={x.client}
          detail={x.name + " · № " + x.id}
          amount={money(summary(x).rest)}
          onPress={() =>
            navigation.push("Transfer", { id, edit, target: x.id })
          }
        />
      ))}
      {!list.length && <Small style={sale.gap}>Подходящих договоров нет</Small>}
    </Page>
  );
}
export function Transfer({ navigation, route }) {
  const { db } = useStore(),
    { id, edit, target } = route.params,
    d = db.deals.find((x) => x.id === id),
    e = d.events.find((x) => x.key === edit),
    dest = db.deals.find((x) => x.id === target);
  const [reason, set] = useState(""),
    { apply, error } = useCommit(navigation, d);
  if (!e)
    return (
      <Page>
        <Bar back="Назад" />
        <Small>Платёж изменён</Small>
      </Page>
    );
  return (
    <Page>
      <Bar back="Назад" />
      <Heading>Перенос платежа</Heading>
      <Pair label={date(e.date, true)} value={money(e.value)} />
      {[d, dest].map((x, i) => (
        <View key={x.id} style={sale.block}>
          <Small>{i ? "ЗАЧИСЛИТЬ" : "СНЯТЬ ЗАПИСЬ"}</Small>
          <Buyer d={x} />
          <Pair
            small
            label="Долг"
            value={
              money(summary(x).rest) +
              " → " +
              money(summary(x).rest + (i ? -1 : 1) * e.value)
            }
          />
        </View>
      ))}
      <Input label="Причина переноса" value={reason} set={set} />
      <Small style={sale.gap}>
        Изменятся только договоры. Сумма поступлений магазина останется прежней.
      </Small>
      <Problem message={error} />
      <Button
        disabled={!reason.trim()}
        onPress={() =>
          apply(
            "transfer",
            { key: edit, target, reason, confirmed: true },
            "Платёж перенесён в договор № " + target,
          )
        }
      >
        Перенести запись
      </Button>
    </Page>
  );
}
export function Closure({ navigation, route }) {
  const { db } = useStore(),
    { id, review } = route.params,
    d = db.deals.find((x) => x.id === id),
    s = summary(d);
  const req = d.refundRequest;
  const [kind, select] = useState(req?.kind || "return"),
    [method, chooseMethod] = useState(req?.method || methods[0]),
    [cost, editCost] = useState(String(req?.retained ?? "")),
    [text, amount] = useState(String(req?.value ?? "")),
    [reason, set] = useState(req?.reason ?? ""),
    [confirmed, check] = useState(false);
  const { apply, error } = useCommit(navigation, d);
  const value =
    kind === "end"
      ? /^\d+$/.test(text)
        ? Number(text)
        : NaN
      : kind === "return"
        ? s.paid
        : 0;
  const retained = cost === "" ? s.paid - value : Number(cost);
  const valid =
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= s.paid &&
    (kind !== "end" || retained === s.paid - value);
  const details = {
    kind,
    reason,
    value,
    ...(kind !== "void" ? { method } : {}),
    ...(kind === "end" ? { retained } : {}),
  };
  if (review && route.params.version !== dealVersion(d))
    return (
      <Page>
        <Bar back="Назад" />
        <Problem message="Договор изменился. Проверьте суммы заново." />
      </Page>
    );
  const voiding = kind === "void";
  return (
    <Page>
      <Bar back="Назад" />
      <Heading>{review ? "Проверка" : "Завершение"}</Heading>
      {!review && !req && (
        <>
          <Small>
            Если деньги не поступали, отмените ошибочный взнос в истории.
            Договор останется открытым.
          </Small>
          <Link onPress={() => navigation.push("ReceiptHistory", { id })}>
            Исправить ошибочный взнос
          </Link>
          {d.unit === "услуга" && (
            <Small>
              Для отмены услуги выберите «Расторжение» и укажите фактическую
              выдачу.
            </Small>
          )}
        </>
      )}
      <Buyer d={d} />
      {review ? (
        <>
          <T b>{closing[review.kind]}</T>
          <Pair label="Закрыть долг" value={money(s.rest)} />
          {review.kind === "void" ? (
            <Small>Продажа и поступления будут исключены из итогов.</Small>
          ) : (
            <Pair label="Вернули клиенту" value={money(review.value)} />
          )}
          <T style={sale.block}>{review.reason}</T>
          <Problem message={error} />
          <Button onPress={() => apply("close", review, closing[review.kind])}>
            Завершить договор
          </Button>
        </>
      ) : (
        <>
          {req ? (
            <>
              <T b>Ожидается выдача · {money(req.value)}</T>
              <Small>
                Долг не изменён. До выдачи новые платежи заблокированы.
              </Small>
              <Link
                onPress={() =>
                  apply("cancelRefund", {}, "Запрос возврата отменён")
                }
              >
                Отменить запрос
              </Link>
            </>
          ) : (
            <Choices
              labels={Object.values(closing)}
              value={closing[kind]}
              set={(v) => {
                select(Object.keys(closing).find((k) => closing[k] === v));
                check(false);
              }}
            />
          )}
          <Pair label="Получено" value={money(s.paid)} />
          <Pair label="Открытый долг" value={money(s.rest)} />
          {kind === "end" && (
            <Input
              label="К возврату клиенту, ₽"
              value={text}
              numeric
              editable={!req}
              set={(v) => amount(v.replace(/\s/g, ""))}
            />
          )}
          {kind === "end" && (
            <>
              <Input
                label="Стоимость выполненной части, ₽"
                numeric
                value={cost}
                placeholder={Number.isFinite(retained) ? String(retained) : ""}
                set={(v) => editCost(v.replace(/\s/g, ""))}
              />
              {!valid && (
                <Problem message="Сначала завершите расчёты. Стоимость выполненной части и выдача должны совпадать с полученной суммой." />
              )}
            </>
          )}
          {!voiding && value > 0 && (
            <>
              <Small>Способ выдачи</Small>
              <Choices
                labels={methods}
                value={method}
                set={(v) => {
                  if (!req) chooseMethod(v);
                }}
              />
            </>
          )}
          {voiding ? (
            <Problem message="Договор и все его платежи исключаются из итогов. История действий сохранится." />
          ) : valid ? (
            <View style={sale.block}>
              <Pair label="Возврат клиенту" value={money(value)} />
              <Pair label="Остаётся магазину" value={money(s.paid - value)} />
              <Pair label="Новый долг" value={money(0)} />
            </View>
          ) : (
            <Problem message="Введите сумму от 0 до полученной суммы." />
          )}
          <Input label="Основание" value={reason} set={set} />
          <Problem message={error} />
          {!req && !confirmed && valid && value > 0 && (
            <Link
              disabled={!reason.trim()}
              onPress={() =>
                apply("refundRequest", details, "Ожидается выдача")
              }
            >
              Ожидать выдачи
            </Link>
          )}
          <Toggle
            label={
              voiding ? "Продажи и поступлений не было" : "Расчёты завершены"
            }
            value={confirmed}
            set={check}
          />
          <Small>Все расчёты проводятся вне приложения.</Small>
          <Button
            style={sale.gap}
            disabled={!valid || !confirmed || !reason.trim()}
            onPress={() =>
              navigation.push("Closure", {
                id,
                version: dealVersion(d),
                review: { ...details, confirmed },
              })
            }
          >
            Проверить
          </Button>
        </>
      )}
    </Page>
  );
}
export function Journal({ navigation, route }) {
  const { db } = useStore(),
    id = route.params?.id,
    d = db.deals.find((x) => x.id === id);
  const [q, search] = useState(""),
    [type, choose] = useState("Все"),
    [period, select] = useState("Всё время"),
    [limit, more] = useState(10);
  const list = lookup(db, q).deals,
    byId = new Map(list.map((x) => [x.id, x]));
  const from =
    period === "Сегодня" ? day : period === "7 дней" ? shift(day, -6) : "";
  const entries = journal(db, id).filter(
    (x) =>
      (byId.has(x.id) || (!id && !q && x.title === "Сверка кассы")) &&
      x.date >= from &&
      (type === "Все" || x.type === type),
  );
  return (
    <Page>
      <Bar back={d ? "К договору" : "Ещё"} />
      <Heading>Журнал</Heading>
      {d && <Buyer d={d} />}
      <SearchBox
        text={q}
        set={(v) => {
          search(v);
          more(10);
        }}
        placeholder="Имя, товар или № договора"
      />
      <View style={sale.gap}>
        <Choices
          labels={["Всё время", "7 дней", "Сегодня"]}
          value={period}
          set={(v) => {
            select(v);
            more(10);
          }}
        />
      </View>
      <Choices
        labels={["Все", "Платежи", "Условия", "Исправления", "Продажи"]}
        value={type}
        set={(v) => {
          choose(v);
          more(10);
        }}
      />
      {entries.slice(0, limit).map((x, i) => {
        const deal = byId.get(x.id);
        return (
          <View key={x.key || i}>
            {entries[i - 1]?.date !== x.date && (
              <Small style={sale.label}>{date(x.date, true)}</Small>
            )}
            <MenuRow
              title={x.title}
              detail={
                deal
                  ? deal.client + " · № " + x.id
                  : "Магазин · " + date(x.actual, true)
              }
              amount={x.value != null ? money(x.value) : null}
              onPress={() => navigation.push("Operation", { entry: x })}
            />
          </View>
        );
      })}
      {!entries.length && <Small style={sale.gap}>Записей не найдено</Small>}
      {entries.length > limit && (
        <Link onPress={() => more(limit + 10)}>Показать ещё</Link>
      )}
      <Small style={sale.gap}>Для сверки сумм используйте «Поступления».</Small>
    </Page>
  );
}
export function Operation({ route, navigation }) {
  const { db } = useStore(),
    x = route.params.entry,
    d = db.deals.find((y) => y.id === x.id);
  return (
    <Page>
      <Bar back="Журнал" />
      <Heading>{x.title}</Heading>
      {d && <Buyer d={d} />}
      {!!x.loggedAt && <Small>Время магазина · {stamp(x.loggedAt, db)}</Small>}
      {!!x.prior && (
        <>
          <Pair label="Цена до изменения" value={money(x.prior)} />
          <Pair label="Новая цена" value={money(x.total)} />
        </>
      )}
      <Pair label="Дата записи" value={date(x.date, true)} />
      {!!x.actual && (
        <Pair
          label={d ? "Дата получения" : "День сверки"}
          value={date(x.actual, true)}
        />
      )}
      <Pair label="Сотрудник" value={x.actor || shopInfo(db).owner} />
      {d && <Pair label="Договор" value={"№ " + x.id} />}
      {x.value != null && <Pair label="Сумма" value={money(x.value)} />}
      {!!x.method && <Pair label="Способ" value={x.method} />}
      {!!x.reason && <T style={sale.block}>{x.reason}</T>}
      {x.before && (
        <>
          <Pair label="Просрочка до" value={money(x.before.late)} />
          <Pair label="После" value={money(x.after.late)} />
          <PlanRows s={x.before} title="До изменения" />
          <PlanRows s={x.after} title="После изменения" />
        </>
      )}
      {!!x.related && (
        <Link onPress={() => navigation.push("Deal", { id: x.related })}>
          Связанный договор № {x.related}
        </Link>
      )}
      {d && (
        <Button
          style={sale.gap}
          onPress={() => navigation.push("Deal", { id: x.id })}
        >
          Открыть договор
        </Button>
      )}
    </Page>
  );
}

export function Settlement({
  route,
  navigation,
  previewReason = "",
  previewCheck = false,
}) {
  const { db, commit, pending, pendingDeals } = useStore(),
    { id } = route.params,
    d = db.deals.find((x) => x.id === id);
  const s = summary(d);
  const [text, change] = useState(String(s.paid)),
    [reason, why] = useState(previewReason),
    [error, msg] = useState("");
  const version = useRef(dealVersion(d)),
    saved = useRef(false);
  const [review, confirm] = useState(previewCheck),
    [previous, conflict] = useState(null);
  function recalculate() {
    version.current = dealVersion(d);
    change(String(s.paid));
    msg("");
    confirm(false);
    conflict(null);
  }
  const value = /^\d+$/.test(text) ? Number(text) : NaN;
  const issue =
    pending?.dealId === id || pendingDeals?.includes(id)
      ? "Сначала проверьте ожидающий платёж."
      : version.current !== dealVersion(d)
        ? "Договор изменился. Проверьте новый остаток."
        : !s.rest || !s.paid || d.refundRequest
          ? "Проверьте подтверждённую оплату и возвраты."
          : !Number.isSafeInteger(value)
            ? "Введите целые рубли."
            : value < s.paid
              ? "Цена ниже полученной суммы. Сначала сверьте переплату."
              : value > s.paid
                ? "Остаётся долг. Закрытие доступно по сумме оплаты."
                : "";
  function save() {
    if (!review || issue || !reason.trim() || saved.current) return;
    confirm(false);
    try {
      submitCommand(
        commit,
        "settle",
        { id, value, reason: reason.trim(), confirmed: true },
        () => {
          saved.current = true;
          navigation.replace("Settled", { id });
        },
        (message, latest) => {
          confirm(false);
          if (latest) conflict(s.paid);
          else msg(message);
        },
      );
    } catch (e) {
      msg(e.message);
    }
  }
  return (
    <Page>
      <Bar back="Действия" />
      <Heading>Изменить цену</Heading>
      <Buyer d={d} />
      <View style={sale.block}>
        <Pair label="Цена рассрочки" value={money(d.total)} />
        <Pair label="Уже внесено" value={money(s.paid)} />
        <Pair label="Осталось" value={money(s.rest)} />
      </View>
      <Input
        label="Новая итоговая цена"
        numeric
        value={text}
        set={(v) => change(v.replace(/\s/g, ""))}
      />
      <Input label="Причина изменения" value={reason} set={why} />
      {Number.isSafeInteger(value) && (
        <View style={sale.block}>
          <Small>{value < s.paid ? "Переплата" : "Останется к оплате"}</Small>
          <T size={34} b>
            {money(Math.abs(value - s.paid))}
          </T>
          <Pair label="Изменение цены" value={money(value - d.total)} />
        </View>
      )}
      <Small>
        Получено {money(s.paid)}. Закрытие не добавит платёж или возврат.
        Будущие требования и задачи закроются.
      </Small>
      <Problem message={issue || error} />
      {version.current !== dealVersion(d) && s.rest > 0 && !d.refundRequest ? (
        <Button onPress={recalculate}>Пересчитать цену</Button>
      ) : (
        <Button
          disabled={!!issue || !reason.trim()}
          onPress={() => confirm(true)}
        >
          Проверить
        </Button>
      )}
      <Sheet
        show={review}
        title="Закрыть рассрочку?"
        close={() => confirm(false)}
      >
        <Buyer d={d} />
        <Trail
          rows={[
            ["", "Исходная цена", money(d.total)],
            ["", "Получено", money(s.paid)],
            ["", "Новая цена", money(value), true],
          ]}
        />
        <Pair label="Остаток" value={money(value - s.paid)} />
        <Pair label="Новые поступления" value={money(0)} />
        <T>{reason.trim()}</T>
        <Problem message={issue} />
        <Button disabled={!!issue} onPress={save}>
          Изменить цену и закрыть
        </Button>
        <Link onPress={() => confirm(false)}>Отмена</Link>
      </Sheet>
      {previous !== null && (
        <ChangeReview
          price
          deal={d}
          prior={previous}
          resume={recalculate}
          close={() => conflict(null)}
          exit={() => navigation.popTo("Deal", { id })}
        />
      )}
    </Page>
  );
}
export function Settled({ route, navigation }) {
  const { db } = useStore(),
    d = db.deals.find((x) => x.id === route.params.id),
    change = d?.priceChange;
  if (!change || summary(d).rest || d.returned)
    return (
      <Page>
        <Bar back="Назад" />
        <Small>Состояние договора изменилось</Small>
      </Page>
    );
  return (
    <Page>
      <Bar back="Рассрочки" />
      <Heading>Рассрочка погашена</Heading>
      <Buyer d={d} />
      <T b style={sale.block}>
        Полностью оплачено · {date(change.date, true)}
      </T>
      <Small>Осталось к оплате</Small>
      <T b size={38}>
        {money(0)}
      </T>
      <Pair label="Получено за весь срок" value={money(summary(d).paid)} />
      <Small style={sale.label}>ИТОГОВАЯ ЦЕНА</Small>
      <View style={sale.block}>
        <Pair label="При оформлении" value={money(change.original)} />
        <Pair label="После изменения" value={money(change.total)} />
      </View>
      <Small style={sale.label}>ИСТОРИЯ ИЗМЕНЕНИЙ</Small>
      <Pair
        label={change.actor + " · " + stamp(change.loggedAt, db)}
        value={money(change.delta)}
      />
      <T>{change.reason}</T>
      <Pair label="Новые поступления" value={money(0)} />
      <Link onPress={() => navigation.push("Journal", { id: d.id })}>
        Журнал рассрочки
      </Link>
      <Link
        onPress={() => navigation.navigate("Отчёты", { screen: "Reports" })}
      >
        Отчёты
      </Link>
      <Button onPress={() => navigation.popToTop()}>К списку рассрочек</Button>
    </Page>
  );
}
const stamp = (time, db) =>
  new Date(time).toLocaleString("ru-RU", {
    timeZone: db.shop?.timeZone || "Europe/Moscow",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
