import { test } from "node:test";
import assert from "node:assert/strict";
import { applyCommand } from "../src/commands.mjs";
import { summary, day, schedule, quote } from "../src/store.mjs";
import { workdayDemo } from "../src/workday.mjs";
import { premium, behavior, networkExample } from "../src/timeline.mjs";
test("Timeline • сеть, последние события и балл без аванса", () => {
  const list = networkExample();
  const p = premium(list);
  assert.deepEqual(
    [
      p.total,
      p.paid,
      p.rest,
      p.late,
      p.active,
      p.count,
      p.good,
      p.bad,
      p.overdue,
      p.score,
    ],
    [113000, 85000, 28000, 20000, 2, 27, 15, 8, 4, 56],
  );
  assert.equal(p.first, "2026-09-12");
  assert.equal(p.last.date, "2026-10-01");
  const d = list[0];
  d.events.unshift({ date: day, value: 5000 });
  const next = premium(list);
  assert.deepEqual(
    [next.rest, next.late, next.score, next.bad, next.overdue],
    [23000, 15000, 56, 9, 3],
  );
  assert.equal(behavior(d), "Частичная оплата");
  d.events.unshift({ date: day, value: 15000 });
  const paid = premium(list);
  assert.deepEqual(
    [paid.rest, paid.active, paid.late, paid.score],
    [8000, 1, 0, 56],
  );
  assert.equal(behavior(d), "Погашено");
  assert.equal(premium([]).score, null);
});
test("Timeline • отметка только в своём договоре, пересмотр и автоматическое снятие", () => {
  const db = workdayDemo();
  const d = db.deals[0];
  const flag = (db, action, reason = "Проверено") =>
    applyCommand(db, {
      type: "stop",
      data: { id: d.id, action, reason, confirmed: true },
    });
  assert.throws(() => flag(db, "mark", " "));
  assert.throws(() => flag({ ...db, member: { id: 1 } }, "mark"));
  const marked = flag(db, "mark");
  assert.equal(behavior(marked.deals[0]), "Платежи прекращены");
  assert.equal(marked.deals[1].stop, undefined);
  assert.deepEqual(summary(d), summary(marked.deals[0]));
  assert.equal(premium([d]).score, premium([marked.deals[0]]).score);
  assert.throws(() => flag(marked, "mark"));
  const pay = (db, value) =>
    applyCommand(db, {
      type: "payment",
      data: {
        id: d.id,
        event: { key: "p" + value, date: day, value, method: "Наличные" },
      },
    });
  const partial = pay(marked, 1000);
  assert.equal(behavior(partial.deals[0]), "Платёж получен");
  assert.equal(behavior(flag(partial, "remove").deals[0]), "Частичная оплата");
  const kept = flag(partial, "keep");
  assert.equal(behavior(kept.deals[0]), "Платежи прекращены");
  const clear = pay(kept, 4000);
  assert.equal(clear.deals[0].stop, undefined);
  assert.equal(behavior(clear.deals[0]), "По графику");
  assert.throws(() => flag(clear, "mark"));
  assert.match(clear.operations[0].title, /снята/);
});
test("Timeline • только точное совпадение документа объединяет учебные магазины", async () => {
  const { demoNetwork } = await import("../src/timeline.mjs");
  const a = workdayDemo(),
    b = workdayDemo();
  const own = premium(a.deals.filter((d) => d.clientId === 1));
  a.clients[0].demoPassport = "one";
  b.clients[0].demoPassport = "other";
  assert.equal(demoNetwork([a, b], "one").rest, own.rest);
  b.clients[0].demoPassport = "one";
  b.deals[0].stop = { reason: "Не передавать" };
  const p = demoNetwork([a, b], "one");
  assert.equal(p.rest, own.rest * 2);
  assert(!JSON.stringify(p).includes("Не передавать"));
  assert.equal(demoNetwork([a, b], undefined).count, 0);
});
test("Паспорт • без номера можно отложить оформление, но нельзя выдать", () => {
  const db = workdayDemo();
  db.shop = { passportRequired: true };
  const data = {
    item: 2,
    clientId: 2,
    variant: 0,
    qty: 1,
    key: "trial",
    months: 3,
    pct: 0,
    deposit: 0,
  };
  const price = db.items[1].variants[0][1];
  const draft = {
    ...data,
    price,
    rows: schedule(quote(price, 0, 3, 0), "2027-01-16"),
  };
  assert.equal(
    applyCommand(db, { type: "draft", data: draft }).drafts.length,
    1,
  );
  assert.throws(() => applyCommand(db, { type: "deal", data }), /паспорт/);
  const changed = applyCommand(db, {
    type: "client",
    data: { ...db.clients[1], note: "Уточнить" },
  });
  assert.equal(changed.clients[1].note, "Уточнить");
});
test("RB-26 • перенос не превращает четыре пропуска в своевременную оплату", () => {
  let db = { deals: networkExample().map((d, i) => ({ ...d, id: i + 1 })) };
  const revise = (value, date) =>
    applyCommand(db, {
      type: "revise",
      data: {
        id: 1,
        input: {
          mode: "count",
          confirmed: true,
          reason: "Перенос",
          value,
          date,
        },
      },
    });
  const snapshot = () => {
    const p = premium(db.deals);
    return [p.rest, p.late, p.good, p.count, p.score, p.missed, p.overdue];
  };
  db = revise(5, "2027-01-12");
  assert.deepEqual(snapshot(), [28000, 0, 15, 27, 56, 4, 0]);
  db = revise(6, "2027-02-12");
  assert.deepEqual(snapshot(), [28000, 0, 15, 27, 56, 4, 0]);
});
test("RB-26 • частичный взнос, будущая дата и исправление до переноса", () => {
  const original = { ...networkExample()[0], id: 1 };
  original.events.unshift({ date: "2026-09-10", key: "partial", value: 2000 });
  const revise = (d) =>
    applyCommand(
      { deals: [d] },
      {
        type: "revise",
        data: {
          id: 1,
          input: {
            mode: "count",
            value: 5,
            date: "2027-01-12",
            confirmed: true,
            reason: "Перенос",
          },
        },
      },
    ).deals[0];
  const changed = revise(original);
  assert.equal(premium([changed]).count, premium([original]).count);
  assert.equal(premium([changed]).missed, 4);
  changed.events[0].value = 5000;
  assert.equal(premium([changed]).missed, 3);
  assert.equal(premium([changed]).good, 3);
  const future = {
    ...original,
    parts: [30000],
    dates: ["2026-12-31"],
    events: [],
  };
  assert.equal(premium([revise(future)]).count, 0);
});
