import { test } from "node:test";
import assert from "node:assert/strict";
import {
  quote,
  summary,
  day,
  key,
  dayAfterMonths,
  schedule,
  record,
  checkRows,
} from "../src/store.mjs";
import { workdayDemo, report } from "../src/workday.mjs";
import { applyCommand } from "../src/commands.mjs";
test("04 • суммы и даты 1200 графиков, наценка на остаток с точностью до сотой процента", () => {
  for (let i = 1; i <= 1200; i++) {
    const price = i * 673 + 100,
      deposit = i * 123,
      months = (i % 120) + 1,
      pct = ((i * 731) % 10001) / 100;
    const q = quote(price, deposit, months, pct);
    const markup = Number(
      (BigInt(price - deposit) * BigInt(Math.round(pct * 100)) + 5000n) /
        10000n,
    );
    assert.equal(q.extra, markup);
    assert.equal(
      q.parts.reduce((a, b) => a + b, deposit),
      price + markup,
    );
    const rows = schedule(q, "2028-01-31", i % 2 ? "month" : "week");
    checkRows(q, rows);
    if (i % 2 && months > 2)
      assert.deepEqual(
        rows.slice(0, 3).map((x) => x.date),
        ["2028-01-31", "2028-02-29", "2028-03-31"],
      );
  }
  assert.throws(() => quote(1000, 0, 6, 12.345));
});
test("04 • сохранение и удаление черновика не меняют ни деньги, ни количество продаж", () => {
  const db = workdayDemo();
  const a = {
    key: key(),
    clientId: 1,
    item: 2,
    variant: 0,
    price: 60000,
    qty: 1,
    deposit: 12000,
    months: 6,
    pct: 15,
  };
  a.rows = schedule(
    quote(a.price, a.deposit, a.months, a.pct),
    dayAfterMonths(day, 1),
    "month",
  );
  const save = { type: "draft", data: a },
    saved = applyCommand(db, save);
  assert.equal(saved.drafts.length, 1);
  assert.deepEqual(report(db), report(saved));
  assert.equal(applyCommand(saved, save).drafts.length, 1);
  const cleared = applyCommand(saved, {
    type: "dropDraft",
    data: { key: a.key },
  });
  assert.equal(cleared.drafts.length, 0);
  assert.deepEqual(report(db), report(cleared));
  const post = { type: "deal", data: { ...a, draftKey: a.key } };
  const done = applyCommand(saved, post);
  assert.equal(done.drafts.length, 0);
  assert.equal(done.deals.length, db.deals.length + 1);
  assert.equal(report(done).received - report(db).received, 12000);
  assert.equal(report(done).debt - report(db).debt, 55200);
  assert.equal(applyCommand(done, post).deals.length, done.deals.length);
  assert.throws(() => applyCommand(done, save));
  assert.throws(() =>
    applyCommand(saved, { ...post, data: { ...post.data, clientId: 2 } }),
  );
});
test("04 • зачисление, изменение, отмена и повторное исправление отражаются в отчёте один раз", () => {
  const db = workdayDemo(),
    initial = report(db);
  let next = db,
    previous;
  for (const value of [5000, 3000, 1000, 0]) {
    const event = {
      key: key(),
      value,
      date: day,
      method: "Наличные",
      ...(previous ? { replaces: previous, reason: "Сверка" } : {}),
    };
    next = record(next, 124, event);
    const r = report(next);
    assert.equal(r.received - initial.received, value);
    assert.equal(initial.debt - r.debt, value);
    assert.equal(initial.late - r.late, value);
    assert.equal(
      summary(next.deals.find((d) => d.id === 124)).rest,
      15000 - value,
    );
    previous = event.key;
  }
});
import { savePlan } from "../src/shops.mjs";
test("04 • шаблон и расчёт принимают одинаковую точность процентов", () => {
  for (const field of ["pct", "deposit"])
    assert.throws(() =>
      savePlan(workdayDemo(), {
        name: "Особый",
        months: 5,
        pct: 7,
        deposit: 20,
        [field]: 1.235,
      }),
    );
});
