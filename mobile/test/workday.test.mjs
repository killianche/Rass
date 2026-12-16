import { test } from "node:test";
import assert from "node:assert/strict";
import {
  record,
  returnSale,
  day,
  summary,
  dayAfterMonths,
} from "../src/store.mjs";
import * as w from "../src/workday.mjs";
test("10–16 декабря • продажи, долг, график, движения и календарь", () => {
  const db = w.workdayDemo(),
    r = w.report(db);
  assert.deepEqual(
    [r.sales.length, r.sold, r.deposits, r.markup, r.received, r.income.length],
    [2, 99900, 33300, 9900, 54800, 7],
  );
  assert.deepEqual([r.debt, r.late, r.overdue.length], [353700, 27500, 4]);
  assert.deepEqual(
    r.overdue.map((x) => x.days),
    [31, 13, 6, 1],
  );
  assert.deepEqual(
    [r.today.plan, r.today.paid, r.today.left, r.today.received],
    [12000, 0, 12000, 6300],
  );
  assert.equal(w.onDay(r, "2026-12-15").left, 12500);
  assert.equal(w.onDay(r, "2026-12-17").plan, 0);
  assert.equal(w.report(db, 0).received, 6300);
  assert.equal(w.report(db, 2).debt, r.debt);
  assert.equal(w.tasks(db).count, 5);
});
const agreement = {
  kind: "Обещал заплатить",
  amount: 5000,
  date: "2026-12-17",
  time: "11:00",
  note: "Завтра",
  key: "promise",
};
test("Обещание • частичное выполнение, доплата, отмена и повторное открытие", () => {
  let db = w.workdayDemo();
  const current = () => w.tasks(db).later.find((t) => t.deal.id === 124);
  db = w.conversation(db, 124, agreement);
  assert.equal(w.tasks(db).count, 4);
  assert.equal(current().left, 5000);
  db = w.conversation(db, 124, {
    key: "note",
    kind: "Только заметка",
    note: "Просил позвонить",
  });
  assert.equal(current().left, 5000);
  db = record(db, 124, { key: "first", value: 2000, date: day });
  const r = w.report(db);
  assert.deepEqual(
    [
      current().left,
      r.received,
      r.debt,
      r.late,
      r.today.left,
      r.today.received,
    ],
    [3000, 56800, 351700, 25500, 12000, 8300],
  );
  db = record(db, 124, { key: "second", value: 3000, date: day });
  assert.equal(current(), undefined);
  assert.equal(summary(db.deals[0]).rest, 10000);
  db = record(db, 124, {
    key: "undo",
    value: 0,
    date: day,
    replaces: "second",
    reason: "Ошибка",
  });
  assert.equal(current().left, 3000);
  db = w.finish(db, 124);
  assert.equal(current(), undefined);
  assert.equal(w.report(db).debt, 351700);
});
test("Задачи отделены от прошлых поступлений, возвраты от продаж", () => {
  let db = w.workdayDemo();
  const d = db.deals[0],
    prior = d.events.find((e) => e.value);
  db = w.conversation(db, 124, agreement);
  db = record(db, 124, {
    key: "past",
    value: 6000,
    date: prior.date,
    replaces: prior.key,
    reason: "Уточнение",
  });
  assert.equal(w.tasks(db).later.find((t) => t.deal.id === 124).left, 5000);
  assert.throws(() =>
    w.conversation(db, 124, { ...agreement, key: "bad", amount: 99999 }),
  );
  assert.throws(() =>
    w.conversation(db, 124, { ...agreement, key: "bad", time: "25:00" }),
  );
  const sale = w.report(db).sales.find((x) => x.start === day);
  db = returnSale(db, sale.id, "Тест");
  const r = w.report(db);
  assert.equal(r.sold, 99900);
  assert.equal(r.received, 48500);
  assert.equal(r.refunds, 6300);
  assert.equal(r.today.received, 0);
});
