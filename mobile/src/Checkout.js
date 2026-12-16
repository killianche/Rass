import React, { useState, useRef } from "react";
import { View } from "react-native";
import {
  T,
  Small,
  Row,
  Pair,
  Heading,
  Page,
  Link,
  Field,
  Tap,
  Button,
  useStore,
  ink,
  white,
  border,
} from "./ui";
import { sale, Problem, Step, Choices, PickDate } from "./SaleUI";
import { ProductRow } from "./Catalog";
import {
  day,
  date,
  money,
  quote,
  rates,
  schedule,
  checkRows,
  create,
  key,
  dayAfterMonths,
} from "./store.mjs";

const periods = ["По месяцам", "По неделям", "Вручную"];
const tomorrow = new Date(Date.parse(day) + 86400000)
  .toISOString()
  .slice(0, 10);
export function Checkout({ navigation, route }) {
  const { db } = useStore(),
    a = route.params,
    x = db.items.find((i) => i.id === a.item);
  const price = x.variants[a.variant][1] * a.qty;
  const [deposit, setDeposit] = useState(
      String(a.deposit ?? Math.round(price * 0.2)),
    ),
    [term, setTerm] = useState(String(a.months ?? 6)),
    [percent, setPercent] = useState(String(a.pct ?? 15)),
    [mode, change] = useState(periods[0]),
    [first, setFirst] = useState(dayAfterMonths(day, 1)),
    [custom, select] = useState(!!a.custom);
  const termInput = useRef(null);
  const plan = rates[Object.keys(rates)[a.plan ?? 0]];
  const data = {
    item: a.item,
    clientId: a.clientId,
    qty: a.qty,
    variant: a.variant,
    deposit: Number(deposit.replace(/\s/g, "")),
    months: Number(term),
    pct: Number(percent.replace(",", ".")),
  };
  let q, error;
  try {
    if (
      !/^\d+$/.test(deposit.replace(/\s/g, "")) ||
      !/^\d+$/.test(term) ||
      !/^\d+([,.]\d{1,2})?$/.test(percent)
    )
      throw Error("Проверьте взнос, срок и наценку.");
    q = quote(price, data.deposit, data.months, data.pct);
  } catch (e) {
    error = e.message;
  }
  function review() {
    const rows = schedule(q, first, mode === periods[1] ? "week" : "month");
    navigation.push("Review", { ...data, rows, manual: mode === periods[2] });
  }
  return (
    <Page>
      <Step n={3} />
      <Heading>Условия</Heading>
      <ProductRow item={x} qty={a.qty} variant={a.variant} />
      <Small style={sale.label}>Полученный первый взнос, ₽</Small>
      <Field
        label="Первый взнос"
        numeric
        selectTextOnFocus
        value={deposit}
        set={setDeposit}
      />
      <Row style={{ marginTop: 12 }}>
        <T b>Количество платежей</T>
        <Link
          onPress={() => {
            select(true);
            termInput.current?.focus();
          }}
        >
          Свой срок
        </Link>
      </Row>
      <Row style={{ flexWrap: "wrap" }}>
        {Object.entries(plan).map(([n, p]) => {
          const active = !custom && n === term && String(p) === percent;
          return (
            <Tap
              key={n}
              accessibilityState={{ selected: active }}
              style={{
                flexGrow: 1,
                borderWidth: 1,
                borderRadius: 13,
                padding: 9,
                backgroundColor: active ? ink : "transparent",
                borderColor: active ? ink : border,
              }}
              onPress={() => {
                select(false);
                setTerm(n);
                setPercent(String(p));
              }}
            >
              <T b center color={active ? white : ink}>
                {n}
              </T>
              <Small center color={active ? white : ink}>
                {p}%
              </Small>
            </Tap>
          );
        })}
      </Row>
      <Row adapt style={{ marginBottom: 16 }}>
        <View style={{ flexGrow: 1 }}>
          <Small style={sale.label}>Срок, платежей</Small>
          <Field
            ref={termInput}
            label="Срок, платежей"
            numeric
            value={term}
            selectTextOnFocus
            set={(v) => {
              select(true);
              setTerm(v);
            }}
          />
        </View>
        <View style={{ flexGrow: 1 }}>
          <Small style={sale.label}>Наценка, %</Small>
          <Field
            label="Наценка, %"
            keyboardType="decimal-pad"
            value={percent}
            selectTextOnFocus
            set={(v) => {
              select(true);
              setPercent(v);
            }}
          />
        </View>
      </Row>
      <Choices
        labels={periods}
        value={mode}
        set={(v) => {
          if (v === mode) return;
          change(v);
          setFirst(
            v === periods[1]
              ? new Date(Date.parse(day) + 7 * 86400000)
                  .toISOString()
                  .slice(0, 10)
              : dayAfterMonths(day, 1),
          );
        }}
      />
      <Small style={sale.label}>Дата первого платежа</Small>
      <PickDate
        value={first}
        min={tomorrow}
        set={setFirst}
        label="Дата первого платежа"
      />
      {mode === periods[2] && (
        <Small style={sale.label}>
          На следующем шаге укажите даты и суммы каждого взноса.
        </Small>
      )}
      <Problem message={error} />
      {q && (
        <View style={sale.gap}>
          <Pair label="Наценка на остаток" value={money(q.extra)} />
          <Pair label="Цена по договору" value={money(q.total)} b />
        </View>
      )}
      <Button disabled={!q} onPress={review}>
        Проверить график
      </Button>
    </Page>
  );
}
export function Review({ navigation, route }) {
  const { db, commit } = useStore(),
    a = route.params,
    x = db.items.find((i) => i.id === a.item),
    buyer = db.clients.find((c) => c.id === a.clientId);
  const terms = quote(
    x.variants[a.variant][1] * a.qty,
    a.deposit,
    a.months,
    a.pct,
  );
  const [rows, set] = useState(a.rows),
    [editing, edit] = useState(a.manual),
    [error, msg] = useState("");
  const token = useRef(null),
    done = useRef(false);
  function patch(i, changes) {
    msg("");
    set(rows.map((r, j) => (i === j ? { ...r, ...changes } : r)));
  }
  function post() {
    if (done.current) return;
    try {
      const clean = rows.map((r) => ({
        ...r,
        value: /^\d+$/.test(r.value) ? Number(r.value) : NaN,
      }));
      checkRows(terms, clean);
      token.current ??= key();
      const next = commit((old) =>
        create(old, { ...a, rows: clean, key: token.current }),
      );
      const found = next.deals.find((d) => d.key === token.current);
      done.current = true;
      navigation.popToTop();
      navigation.navigate("Рассрочки", {
        screen: "Deal",
        params: { id: found.id, notice: "Рассрочка записана" },
        initial: false,
      });
    } catch (e) {
      msg(e.message);
    }
  }
  return (
    <Page>
      <Step n={4} />
      <Heading>Проверка</Heading>
      <Row>
        <T b>{buyer.name}</T>
        <Link
          onPress={() =>
            navigation.push("Clients", { pick: true, review: true })
          }
        >
          Изменить
        </Link>
      </Row>
      <ProductRow item={x} variant={a.variant} qty={a.qty} />
      <Pair label={"Наценка · " + a.pct + "%"} value={money(terms.extra)} />
      <Pair label="Цена по договору" value={money(terms.total)} />
      <Pair label="Получено сразу" value={money(terms.deposit)} />
      <View style={sale.block}>
        <Small>Осталось получить</Small>
        <T title size={29}>
          {money(terms.total - terms.deposit)}
        </T>
      </View>
      <Row>
        <T b>График</T>
        <Link
          label={editing ? "Готово" : "Изменить график"}
          onPress={() => edit(!editing)}
        >
          {editing ? "Готово" : "Изменить"}
        </Link>
      </Row>
      {rows.map((r, i) =>
        editing ? (
          <Row key={i} adapt style={{ marginVertical: 4 }}>
            <Small>{i + 1}</Small>
            <PickDate
              label={"Дата " + (i + 1)}
              value={r.date}
              min={tomorrow}
              set={(date) => patch(i, { date })}
            />
            <Field
              label={"Сумма " + (i + 1)}
              numeric
              selectTextOnFocus
              style={{ flexGrow: 1, flexShrink: 1, textAlign: "right" }}
              value={r.value}
              set={(value) => patch(i, { value: value.replace(/\s/g, "") })}
            />
          </Row>
        ) : (
          <Pair
            key={i}
            label={date(r.date, true)}
            value={money(Number(r.value) || 0)}
          />
        ),
      )}
      <Problem message={error} />
      <Button style={sale.gap} onPress={post}>
        Записать рассрочку
      </Button>
      <Small center>Запись для учёта. Деньги с клиента не списываются.</Small>
    </Page>
  );
}
