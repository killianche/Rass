import test from "node:test";
import assert from "node:assert/strict";
import { day, summary } from "../src/store.mjs";
import { applyCommand } from "../src/commands.mjs";
import {
  dayTotals,
  taskFor,
  workdayDemo,
  shift,
  report,
} from "../src/workday.mjs";
import { practiceDay } from "../src/practice.mjs";
import { allowed } from "../../server/access.mjs";
const run = (db, type, data) => applyCommand(db, { type, data });
test("5.5 • девять шагов, без двойного дохода и фиктивного платежа", () => {
  const days = Array.from({ length: 10 }, (_, i) => practiceDay(i));
  assert.deepEqual(
    days.map((r) => r.debt),
    [0, 80000, 90000, 90000, 75000, 70000, 72000, 65000, 10000, 0],
  );
  assert.deepEqual(
    days.map((r) => r.cash),
    [0, 20000, 20000, 20000, 20000, 25000, 23000, 20000, 20000, 20000],
  );
  const r = days.at(-1);
  assert.equal(r.gross, 93000);
  assert.equal(r.refunds, 3000);
  assert.equal(r.net, 90000);
  assert.equal(r.card, 15000);
  assert.equal(r.transfer, 55000);
  assert.equal(r.adjustment, -10000);
  assert.equal(r.movements.length, 5);
});
test("5.5 • прошлый день, исправление и неизвестный способ", () => {
  const db = workdayDemo();
  const date = shift(day, -1);
  const d = {
    ...db.deals[0],
    start: date,
    deposit: 3000,
    depositMethod: undefined,
    events: [
      { key: "1", date, value: 1200, method: "Карта" },
      { key: "2", date: day, value: 2200, method: "Другое" },
    ],
  };
  const result = dayTotals({ ...db, deals: [d] }, date);
  assert.equal(result.gross, 4200);
  assert.equal(result.card, 1200);
  assert.equal(result.cash, 0);
  assert.equal(result.unknown, true);
  assert.equal(result.other, 0);
});
test("5.2.6 • отменённый взнос возвращает задачу, перенос сохраняет историю", () => {
  let db = workdayDemo();
  const d = db.deals[0],
    id = d.id;
  const pay = (key, value, replaces) => {
    db = run(db, "payment", {
      id,
      event: {
        key,
        date: day,
        value,
        method: "Карта",
        ...(replaces ? { replaces, reason: "Ошибка" } : {}),
      },
    });
  };
  const task = () => taskFor(db.deals[0]);
  db = run(db, "conversation", {
    id,
    input: {
      kind: "Обещал заплатить",
      key: "promise",
      amount: 5000,
      date: day,
      time: "11:00",
    },
  });
  pay("one", 2000);
  pay("two", 3000);
  assert(task().done);
  const change = {
    type: "postpone",
    data: { id, key: "promise", from: day, date: shift(day, 4) },
  };
  assert.throws(() => applyCommand(db, change));
  pay("void", 0, "two");
  assert.equal(task().left, 3000);
  assert(!task().done);
  const amount = report(db).received,
    rest = summary(db.deals[0]).rest;
  assert(!allowed(db, { rights: ["payments", "clients"] }, change));
  assert.throws(() =>
    applyCommand(db, { ...change, data: { ...change.data, key: "wrong" } }),
  );
  db = applyCommand(db, change);
  assert.equal(report(db).received, amount);
  assert.equal(summary(db.deals[0]).rest, rest);
  assert.equal(task().key, "promise");
  assert.equal(task().left, 3000);
  assert.equal(task().date, shift(day, 4));
  assert.equal(task().amount, 5000);
  assert.throws(() => applyCommand(db, change));
  pay("fix", 1000, "one");
  assert.equal(task().left, 4000);
});
