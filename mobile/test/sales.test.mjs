import { initial } from "./legacy.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import * as s from "../src/store.mjs";

test("Контакты, переход со старых записей, тёзки и дубли телефонов", () => {
  const { items, deals } = initial();
  const old = { items, deals: deals.map(({ clientId, ...d }) => d) };
  let db = s.withClients(old);
  const a = db.clients[0];
  assert.equal(db.deals[0].clientId, a.id);
  assert.equal(s.withClients(db), db);
  assert.throws(
    () => s.saveClient(db, { name: "Другой", phone: "8 000 000 00 01" }),
    /уже/,
  );
  db = s.saveClient(db, {
    name: a.name,
    phone: "+7 999 123 45 67",
    other: "89991234568",
  });
  assert.throws(
    () => s.saveClient(db, { name: "Б", phone: "89991234568" }),
    /уже/,
  );
  assert.throws(() => s.saveClient(db, { name: "В", phone: "12" }), /телефон/);
  db = s.saveClient(db, { ...a, name: "Новое имя" });
  assert.equal(db.deals[0].client, "Новое имя");
  assert.equal(db.clients.filter((c) => c.name === a.name).length, 1);
});
const order = {
  item: 2,
  variant: 1,
  qty: 1,
  months: 6,
  pct: 15,
  deposit: 14400,
  key: "sale",
};
test("Продажа 256 ГБ, недели, свой график, защита от повтора и смены клиента", () => {
  const db = initial(),
    a = { ...order, clientId: db.clients[0].id };
  const rows = s.schedule(s.quote(72000, 14400, 6, 15), "2027-01-15", "week");
  assert.deepEqual(
    rows.map((r) => r.value),
    Array(6).fill(11040),
  );
  assert.equal(rows[1].date, "2027-01-22");
  rows[0].value -= 40;
  rows[1].value += 40;
  const input = { ...a, rows };
  const next = s.create(db, input);
  assert.equal(next.deals[0].total, 80640);
  assert.equal(s.summary(next.deals[0]).rest, 66240);
  assert.equal(s.summary(next.deals[0]).rows[1].value, 11080);
  assert.equal(s.create(next, input), next);
  assert.throws(() => s.create(next, { ...input, clientId: db.clients[1].id }));
  for (const patch of [
    { value: 1 },
    { date: "2027-02-30" },
    { date: "2027-01-22" },
    { date: "2020-01-01" },
  ]) {
    assert.throws(() =>
      s.create(db, {
        ...a,
        rows: rows.map((r, i) => (i ? r : { ...r, ...patch })),
      }),
    );
  }
});
test("Взносы, частичное погашение, перенос на следующий срок, исправление и возврат", () => {
  let db = initial();
  const d = db.deals[0];
  const e = {
    key: "paid",
    value: 7000,
    date: s.day,
    method: "Перевод",
    memo: "тест",
  };
  assert.deepEqual(
    s.allocation(d, e.value).map((x) => [x.applied, x.rest]),
    [
      [5000, 0],
      [2000, 3000],
    ],
  );
  assert.throws(() => s.record(db, 124, { ...e, value: 17000 }));
  db = s.record(db, 124, e);
  assert.equal(s.record(db, 124, e), db);
  assert.throws(() => s.record(db, 124, { ...e, method: "Карта" }));
  assert.throws(() => s.record(db, 123, e));
  assert.equal(s.summary(db.deals[0]).rest, 8000);
  const correction = {
    ...e,
    key: "edit",
    value: 4000,
    reason: "Ошибка",
    replaces: e.key,
  };
  assert.throws(() => s.record(db, 124, { ...correction, reason: " " }));
  db = s.record(db, 124, correction);
  assert.equal(s.summary(db.deals[0]).rest, 11000);
  assert.equal(s.record(db, 124, correction), db);
  assert.equal(s.record(db, 124, e), db);
  assert.throws(() => s.record(db, 124, { ...e, value: 3000 }));
  assert.throws(() => s.record(db, 124, { ...correction, key: "other" }));
  db = s.record(db, 124, {
    ...correction,
    key: "cancel",
    value: 0,
    replaces: "edit",
  });
  assert.equal(s.summary(db.deals[0]).rest, 15000);
  assert.throws(() => s.returnSale(db, 124, " "));
  db = s.returnSale(db, 124, "Полный возврат");
  assert.equal(s.summary(db.deals[0]).rest, 0);
  assert.equal(s.summary(db.deals[0]).paid, 0);
  assert.equal(db.deals[0].returned.paid, 30000);
  assert.equal(db.deals[0].parts.length, 6);
  assert.throws(() => s.record(db, 124, { ...e, key: "more" }));
  assert.throws(() => s.returnSale(db, 124, "повтор"));
});

test("Цена только для этой рассрочки • скидка, повышение, повтор и валидация", () => {
  const db = initial();
  db.items.find((x) => x.id === 4).unit = "час";
  const input = {
    ...order,
    clientId: 1,
    item: 4,
    variant: 0,
    qty: 2,
    price: 27000,
    deposit: 6000,
    pct: 5,
  };
  const next = s.create(db, input);
  const d = next.deals[0];
  assert.equal(d.price, 27000);
  assert.equal(d.total, 28050);
  assert.equal(d.extra, 1050);
  assert.deepEqual(d.parts, Array(6).fill(3675));
  assert.equal(next.items.find((x) => x.id === 4).variants[0][1], 15000);
  assert.equal(s.create(next, input), next);
  assert.throws(() => s.create(next, { ...input, price: 31000 }), /изменился/);
  const higher = s.create(next, { ...input, key: "more", price: 31000 });
  assert.equal(higher.deals[0].total, 32250);
  assert.equal(
    s.create(higher, { ...input, key: "regular", price: undefined }).deals[0]
      .price,
    30000,
  );
  for (const price of [0, -10, 1e9 + 1, 6000, 27000.5, NaN, "27000"])
    assert.throws(() => s.create(db, { ...input, price }));
  assert.throws(
    () =>
      s.create(db, {
        ...input,
        rows: s.schedule(s.quote(30000, 6000, 6, 5), "2027-01-15", "month"),
      }),
    /Сумма платежей/,
  );
});
