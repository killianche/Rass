import { initial } from "./legacy.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  quote,
  create,
  summary,
  record,
  profile,
  dayAfterMonths,
  day,
  findDeals,
  saveItem,
} from "../src/store.mjs";
test("Открытые и просрочки. Договор 124", () => {
  const db = initial(),
    d = db.deals[0],
    s = summary(d);
  assert.equal(findDeals(db, "open").length, 18);
  assert.equal(findDeals(db, "late").length, 3);
  assert.deepEqual(
    [s.paid, s.rest, s.late, s.next.date],
    [30000, 15000, 5000, "2026-12-10"],
  );
  assert.equal(findDeals(db, "open", "Диев").length, 2);
  assert.equal(findDeals(db, "open", "124")[0].id, 124);
  const p = profile(db, d.client);
  assert.deepEqual(
    [p.count, p.good, p.bad, p.late, p.total, p.paid, p.rest, p.debt],
    [5, 20, 2, 2, 24, 126000, 45000, 15000],
  );
});
test("Частичное погашение, остаток, история, закрытие и недопустимый повтор", () => {
  let db = initial();
  const pay = (value, key) => record(db, 124, { value, key, date: day });
  for (let x of [-10, 0, 0.5, 15001, NaN]) assert.throws(() => pay(x, "x"));
  db = pay(2000, "1");
  assert.equal(pay(2000, "1"), db);
  assert.throws(() => pay(3000, "1"));
  assert.equal(summary(db.deals[0]).late, 3000);
  db = record(db, 124, { note: "Перезвонить", key: "n", date: day });
  assert.equal(summary(db.deals[0]).rest, 13000);
  db = pay(6000, "2");
  assert.equal(summary(db.deals[0]).next.rest, 2000);
  assert.equal(profile(db, db.deals[0].client).bad, 3);
  db = pay(7000, "3");
  assert.equal(summary(db.deals[0]).rest, 0);
  assert.ok(findDeals(db, "closed").some((d) => d.id === 124));
  assert.throws(() => pay(1, "4"));
});
test("Калькулятор и копейки не теряются при делении целых рублей", () => {
  assert.deepEqual(quote(60000, 12000, 6, 15).parts, Array(6).fill(9200));
  assert.deepEqual(quote(100, 0, 3, 0).parts, [34, 33, 33]);
  for (let n = 1; n <= 60; n++) {
    const q = quote(10001, 155, n, 13.5);
    assert.equal(
      q.parts.reduce((a, b) => a + b, 155),
      q.total,
    );
  }
  assert.equal(dayAfterMonths("2028-01-31", 1), "2028-02-29");
  for (let v of [
    [12, 12, 3, 0],
    [3, 0, 6, 0],
    [100, 0, 0, 15],
    [100, -2, 6, 0],
    [2, 0, 2, -1],
  ])
    assert.throws(() => quote(...v));
});
test("Услуга 80 м², выбор варианта, снимок цены, повтор и редактирование", () => {
  let db = initial();
  const a = {
    item: 1,
    variant: 1,
    qty: 80,
    deposit: 28800,
    months: 6,
    pct: 15,
    client: db.deals[0].client,
    key: "order",
  };
  db = create(db, a);
  const d = db.deals[0];
  assert.deepEqual(
    [d.price, d.total, summary(d).next.value],
    [144000, 161280, 22080],
  );
  assert.equal(create(db, a), db);
  assert.throws(() => create(db, { ...a, key: "q", variant: 9 }));
  assert.throws(() => create(db, { ...a, key: "u", client: "" }));
  db = saveItem(db, {
    ...db.items[0],
    name: "Новая цена",
    variants: [["Другой", 100]],
  });
  assert.equal(db.deals[0].name, "Монтаж отопления");
  assert.throws(() => saveItem(db, { name: "", variants: [] }));
});
