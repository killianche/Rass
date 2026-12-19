import test from "node:test";
import assert from "node:assert/strict";
import { day, summary, record, saveClient, create } from "../src/store.mjs";
import { workdayDemo, report, taskFor } from "../src/workday.mjs";
import {
  revise,
  propose,
  moveReceipt,
  closeDeal,
  journal,
  dealHistory,
  eligible,
} from "../src/lifecycle.mjs";
import {
  templates,
  savePlan,
  defaultPlan,
  lookup,
  loadStores,
  addShop,
  editShop,
} from "../src/shops.mjs";
const input = {
  mode: "count",
  value: 5,
  date: "2027-01-16",
  reason: "Заявление",
  confirmed: true,
};
test("Отсрочка, перенос и новый график • оплаченные части остаются на месте", () => {
  const db = workdayDemo(),
    d = db.deals[0];
  assert.equal(summary(d).late, 5000);
  assert.deepEqual(
    propose(d, input)
      .after.rows.slice(-5)
      .map((x) => x.value),
    Array(5).fill(3000),
  );
  assert.deepEqual(
    propose(d, { ...input, mode: "amount", value: 4000 })
      .after.rows.slice(-4)
      .map((x) => x.value),
    [4000, 4000, 4000, 3000],
  );
  const half = record(db, 124, { key: "half", value: 2000, date: day }),
    h = half.deals[0];
  const moved = propose(h, {
    mode: "move",
    index: 3,
    date: "2026-12-20",
  }).after;
  assert.deepEqual(
    moved.rows.slice(3, 5).map((x) => [x.date, x.value, x.rest]),
    [
      ["2026-12-10", 2000, 0],
      ["2026-12-20", 3000, 3000],
    ],
  );
  assert.deepEqual(
    propose(h, { mode: "move", index: 4, date: "2027-01-16" }).after.rows[3],
    summary(h).rows[3],
  );
  assert.equal(
    propose(h, { mode: "delay", value: 1 }).after.next.date,
    "2027-01-10",
  );
  for (const patch of [
    { mode: "amount", value: 1 },
    { mode: "count", value: 37 },
    { mode: "move", index: 3, date: "2027-01-10" },
    { mode: "delay", value: 4 },
    { confirmed: false },
    { reason: "" },
  ])
    assert.throws(() => revise(db, 124, { ...input, ...patch }));
  const next = revise(half, 124, input);
  assert.equal(summary(next.deals[0]).rest, 13000);
  assert.equal(summary(next.deals[0]).late, 0);
  assert.equal(next.deals[0].total, d.total);
  assert.equal(journal(next, 124)[0].before.late, 3000);
  assert.equal(report(next).debt, report(half).debt);
});
test("Перенос платежа атомарный, не дублирует поступление и сохраняет фото", () => {
  let db = workdayDemo();
  const d = db.deals[0],
    dest = db.deals[1],
    e = d.events.find((x) => x.date === "2026-11-10" && x.value);
  e.photo = "demo.jpg";
  dest.task.amount = 10000;
  dest.task.since = "2026-11-10";
  const a = { key: e.key, target: dest.id, reason: "ошибка", confirmed: true };
  assert(!eligible(d, e, d));
  assert(!eligible(d, e, db.deals[11]));
  const next = moveReceipt(db, d.id, a);
  assert.equal(summary(next.deals[0]).rest, 20000);
  assert.equal(summary(next.deals[1]).rest, 23000);
  assert.equal(taskFor(next.deals[1]).left, 10000);
  const corrected = record(next, dest.id, {
    key: "edited",
    date: e.date,
    value: 3000,
    replaces: next.deals[1].events[0].key,
    reason: "Сумма",
  });
  assert.equal(taskFor(corrected.deals[1]).left, 10000);
  assert.equal(report(db).debt, report(next).debt);
  assert.equal(
    report(db).movements.reduce((s, x) => s + x.value, 0),
    report(next).movements.reduce((s, x) => s + x.value, 0),
  );
  assert.equal(next.deals[0].events.find((x) => x.previous)?.photo, "demo.jpg");
  assert(!next.deals[1].events.some((x) => x.photo));
  assert.equal(journal(next, d.id)[0].related, dest.id);
  assert.equal(journal(next, dest.id)[0].related, d.id);
  const sent = dealHistory(next, next.deals[0]).filter((x) =>
    x.title.includes("Перенос в договор"),
  );
  const received = dealHistory(corrected, corrected.deals[1]).filter((x) =>
    x.title.includes("Зачёт из договора"),
  );
  assert.equal(sent.length, 1);
  assert.equal(sent[0].value, e.value);
  assert.equal(received.length, 1);
  assert.equal(received[0].receiptKey, "edited");
  assert.throws(() => moveReceipt(next, d.id, a));
  assert.throws(() => moveReceipt(db, d.id, { ...a, target: d.id }));
  assert.throws(() => moveReceipt(db, d.id, { ...a, confirmed: false }));
});
test("Завершение • возврат, расторжение, ошибка и архив", () => {
  const db = workdayDemo(),
    s = report(db),
    id = s.sales[0].id,
    common = { reason: "Тест", confirmed: true };
  const terminated = closeDeal(db, 124, {
    ...common,
    kind: "end",
    value: 19000,
  });
  assert.equal(report(terminated).received, s.received - 19000);
  assert.equal(summary(terminated.deals[0]).rest, 0);
  assert.throws(() =>
    closeDeal(terminated, 124, { ...common, kind: "return" }),
  );
  assert.throws(() =>
    closeDeal(db, 124, { ...common, kind: "end", value: 31000 }),
  );
  assert.equal(
    report(closeDeal(db, 124, { ...common, kind: "return" })).received,
    s.received - 30000,
  );
  const voided = closeDeal(db, id, { ...common, kind: "void" });
  assert.equal(report(voided).sold, s.sold - s.sales[0].total);
  assert(!report(voided).movements.some((x) => x.deal.id === id));
  assert(journal(voided, id).length >= 2);
});
test("Шаблон меняет только будущие расчёты, анкета и поиск", () => {
  const db = workdayDemo(),
    plan = { name: "Четыре", months: 4, pct: 0, deposit: 0 };
  let next = savePlan(db, plan, true);
  assert.equal(templates(next).length, 4);
  assert.equal(defaultPlan(next).months, 4);
  assert.deepEqual(next.deals, db.deals);
  assert.throws(() => savePlan(db, { ...plan, deposit: 100 }));
  assert.equal(lookup(db, "Амир").deals.length, 2);
  assert.equal(lookup(db, "№ 124").deals[0].id, 124);
  assert.equal(lookup(db, "00 01").clients[0].id, 1);
  assert(lookup(db, "холод").items.length);
  const c = db.clients[0];
  assert.throws(() => saveClient(db, { ...c, guarantor: "Имя" }));
  assert.throws(() => saveClient(db, { ...c, documentDigits: "12" }));
  assert.throws(() =>
    saveClient(db, { ...c, guarantor: "Имя", guarantorPhone: c.phone }),
  );
});
test("Старые данные сохраняются, магазины изолированы, контакты независимы", () => {
  const db = workdayDemo(),
    all = loadStores(db);
  assert.deepEqual(all.shops[0].deals, db.deals);
  const newer = addShop(all, {
    name: "Тест",
    owner: "Анна",
    login: "+70000000087",
  });
  assert.equal(newer.shops[1].deals.length, 0);
  assert.throws(() =>
    addShop(newer, { name: "Другой", owner: "Тест", login: "80000000087" }),
  );
  const shop = editShop(newer.shops[1], { phone: "+70000000012" });
  assert.equal(shop.shop.login, "+70000000087");
  assert.equal(loadStores(JSON.parse(JSON.stringify(newer))).shops.length, 2);
});

test("История 02 • недоплата, погашение, исправление и возврат", () => {
  let db = workdayDemo();
  const late = () =>
    dealHistory(db, db.deals[0]).filter((x) => x.delayDays != null);
  const add = (e) => {
    db = record(db, 124, e);
  };
  add({ key: "onTime", date: "2026-12-10", value: 2000 });
  add({ key: "latePart", date: "2026-12-11", value: 1000 });
  assert.deepEqual(
    late().map((x) => [x.date, x.value, x.delayDays, x.settled]),
    [["2026-12-10", 2000, 6, false]],
  );
  add({ key: "paid", date: "2026-12-13", value: 2000 });
  assert.deepEqual(
    late().map((x) => [x.value, x.delayDays, x.settled]),
    [[3000, 3, true]],
  );
  add({
    key: "correct",
    date: "2026-12-10",
    value: 2000,
    replaces: "paid",
    reason: "Уточнена дата",
  });
  assert.deepEqual(
    late().map((x) => [x.value, x.delayDays, x.settled]),
    [[1000, 1, true]],
  );
  add({
    key: "cancel",
    date: "2026-12-10",
    value: 0,
    replaces: "correct",
    reason: "Отмена",
  });
  assert.equal(late()[0].value, 2000);
  assert(!journal(db, 124).some((x) => x.delayDays));
  db.deals[0].returned = { date: day, paid: 33000 };
  assert.equal(late().length, 0);
});
