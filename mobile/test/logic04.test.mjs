import test from "node:test";
import assert from "node:assert/strict";
import { quote, record, summary, day } from "../src/store.mjs";
import { applyCommand } from "../src/commands.mjs";
import { report, workdayDemo, taskFor } from "../src/workday.mjs";
import { journal } from "../src/lifecycle.mjs";
import { staffCorrection, project } from "../../server/access.mjs";
function scenario() {
  const db = workdayDemo(),
    d = db.deals[0];
  Object.assign(d, {
    total: 100000,
    deposit: 20000,
    parts: Array(8).fill(10000),
    dates: undefined,
    start: day,
    events: [
      {
        value: 70000,
        key: "initial",
        date: day,
        method: "Наличные",
        actorId: 3,
        loggedAt: Date.now(),
      },
    ],
  });
  return { ...db, deals: [d], shop: { owner: "Кира" } };
}
const run = (db, type, data) => applyCommand(db, { type, data });
test("04 • своя цена ниже каталога и предел первого взноса", () => {
  const q = quote(100000, 20000, 10, 0, "fixed", 90000);
  assert.equal(q.extra, -10000);
  assert.deepEqual(q.parts, Array(10).fill(7000));
  assert.throws(() => quote(100000, 90000, 10, 0, "fixed", 90000));
  assert.equal(quote(100000, 101000, 10, 0, "fixed", 120000).total, 120000);
  for (let i = 1; i <= 10000; i++) {
    const price = 1e4 + 7919 * i,
      deposit = i * 7,
      months = 1 + (i % 36),
      bp = i % 10001;
    const pricing = ["base", "balance", "fixed"][i % 3];
    const fixed = pricing === "fixed" ? price - 514 : undefined;
    const a = quote(
      price,
      deposit,
      months,
      fixed ? 0 : bp / 100,
      pricing,
      fixed,
    );
    const t =
      fixed ??
      price +
        Number(
          (BigInt(pricing === "base" ? price : price - deposit) * BigInt(bp) +
            5000n) /
            10000n,
        );
    assert.equal(a.total, t);
    assert.equal(
      a.parts.reduce((a, b) => a + b, deposit),
      t,
    );
    assert.equal(
      a.parts.at(-1),
      Math.floor((t - deposit) / months) + ((t - deposit) % months),
    );
  }
});
test("04 • доступ завершается строго через сутки после первой записи", () => {
  const db = scenario(),
    d = db.deals[0],
    member = { id: 3, rights: ["payments", "correctOwn"] },
    e = d.events[0],
    t = Date.now();
  e.previous = { ...e, loggedAt: t - 86399999 };
  const x = {
    id: d.id,
    event: {
      replaces: e.key,
      value: 60000,
      date: day,
      method: "Карта",
      reason: "Чек",
    },
  };
  assert.equal(staffCorrection(db, member, x, t), e);
  assert.equal(staffCorrection(db, member, x, t + 1), false);
  e.previous.loggedAt = t - 86401000;
  assert(!project({ day, db }, member).db.queue[0].events[0].key);
  delete e.previous.loggedAt;
  assert.equal(staffCorrection(db, member, x, t), false);
});
test("04 • цена снижается до оплаты, график закрыт, касса неизменна, правка открывает долг от новой цены", () => {
  const db = scenario(),
    d = db.deals[0],
    id = d.id;
  d.task = { amount: 5000, key: "initial", since: day };
  const close = (source, value, reason = "Согласовано") =>
    run(source, "settle", { id, value, reason, confirmed: true });
  for (const n of [89999, 90001, 0, 100000]) assert.throws(() => close(db, n));
  assert.throws(() => close(db, 90000, " "));
  const out = close(db, 90000),
    deal = out.deals[0];
  assert.throws(() => close(out, 90000));
  assert.equal(summary(deal).rest, 0);
  assert.equal(summary(deal).late, 0);
  assert.equal(summary(deal).rows.length, 7);
  assert(taskFor(deal).done);
  assert.equal(report(out).received, 90000);
  assert.equal(report(out).sold, 100000);
  assert.equal(report(out).adjustment, -10000);
  assert.equal(report(out).refunds, 0);
  assert.equal(
    journal(out, id).find((e) => e.type === "Продажи").value,
    100000,
  );
  assert.equal(out.operations[0].actor, "Кира");
  assert.equal(deal.events.length, 1);
  const corrected = record(out, id, {
    replaces: "initial",
    key: "next",
    date: day,
    value: 67000,
    reason: "Чек",
  });
  assert.equal(summary(corrected.deals[0]).rest, 3000);
  assert.equal(report(corrected).received, 87000);
  assert.throws(() =>
    close({ ...db, deals: [{ ...d, deposit: 0, events: [] }] }, 0),
  );
});
test("04 • касса магазина учитывает только наличные и не меняет долг", () => {
  const db = scenario();
  const cash = run(db, "cashCheck", { date: day, value: 69000 });
  assert.equal(cash.operations[0].difference, -1000);
  assert.equal(cash.operations[0].actor, "Кира");
  assert.equal(report(cash).debt, 10000);
  assert.throws(() => run(db, "cashCheck", { date: day, value: -1 }));
});
import * as shops from "../src/shops.mjs";
test("04 • календарь магазина всегда по Москве", () => {
  assert.equal(
    shops.businessDate("Asia/Vladivostok", Date.UTC(2026, 11, 31, 15)),
    "2027-01-01",
  );
  const db = shops.addShop(
    { shops: [] },
    {
      login: "+70000000004",
      owner: "А",
      name: "Б",
      timeZone: "Asia/Vladivostok",
    },
  ).shops[0];
  assert.equal(db.shop.timeZone, "Europe/Moscow");
  assert.throws(() => shops.editShop(db, { timeZone: "Asia/Omsk" }));
  const old = {
    ...db,
    shop: { ...db.shop, timeZone: "Asia/Omsk" },
    deals: scenario().deals,
  };
  const originalDeals = structuredClone(old.deals);
  const restored = shops.loadStores({ shops: [old], active: 0 }).shops[0];
  assert.equal(restored.shop.timeZone, "Europe/Moscow");
  assert.deepEqual(restored.deals, originalDeals);
  assert.equal(
    shops.businessDate(restored.shop.timeZone, Date.UTC(2026, 11, 31, 20, 59)),
    "2026-12-31",
  );
  assert.equal(
    shops.businessDate(restored.shop.timeZone, Date.UTC(2026, 11, 31, 21)),
    "2027-01-01",
  );
});
test("04 • ожидание выдачи сохраняет долг и блокирует операции до выдачи либо отмены", () => {
  const db = scenario(),
    id = db.deals[0].id,
    input = {
      reason: "Отказ",
      kind: "end",
      value: 10000,
      retained: 80000,
      method: "Наличные",
    };
  const waiting = run(db, "refundRequest", { id, input });
  assert.equal(report(waiting).gross, report(db).gross);
  assert.throws(
    () =>
      run(waiting, "payment", {
        id,
        event: { key: "c", date: day, value: 500 },
      }),
    /выдач/,
  );
  assert.throws(() =>
    run(waiting, "close", {
      id,
      input: { ...input, value: 0, confirmed: true },
    }),
  );
  assert.throws(() =>
    run(db, "close", {
      id,
      input: { ...input, retained: 95000, confirmed: true },
    }),
  );
  const cancelled = run(waiting, "cancelRefund", { id, input: {} });
  assert.ok(!cancelled.deals[0].refundRequest);
  const closed = run(waiting, "close", {
    id,
    input: { ...input, confirmed: true },
  });
  assert.equal(closed.deals[0].returned.paid, 10000);
  assert.equal(
    report(closed).movements.find((m) => m.value < 0).method,
    "Наличные",
  );
});
test("04 • пересчёт дня сохраняет предыдущий срез поступлений", () => {
  const db = scenario(),
    id = db.deals[0].id;
  const next = record(db, id, {
    replaces: "initial",
    key: "new",
    value: 68000,
    method: "Карта",
    date: day,
    reason: "Сверка",
  });
  assert.equal(
    next.reportRevisions[0].before - next.reportRevisions[0].after,
    2000,
  );
});
import { makeClient } from "../src/api.mjs";
test("04 • сбой ответа не блокирует другой договор, обе попытки переживают перезапуск", async () => {
  const storage = new Map(),
    vault = {
      getItemAsync: (k) => storage.get(k),
      setItemAsync: (k, v) => storage.set(k, v),
      deleteItemAsync: (k) => storage.delete(k),
    };
  const base = {
    db: { shop: {}, clients: [], items: [], deals: [] },
    version: 1,
    day: "2026-12-16",
    shopId: "a",
  };
  let offline = false,
    n = 0;
  const cfg = {
    url: "https://example.invalid",
    vault,
    uuid: () => String(++n),
    request: async (url, init) => {
      if (offline) throw Error("Нет связи");
      return new Response(
        JSON.stringify(
          url.includes("/status/")
            ? { ...base, checked: url.split("/").pop(), applied: false }
            : { ...base, token: "x" },
        ),
      );
    },
  };
  const client = makeClient(cfg),
    state = await client.auth("login", {});
  const pay = (id) => ({
    type: "payment",
    data: { id, event: { key: "x" + id, value: 100 } },
  });
  offline = true;
  const first = await client.save(state, pay(1));
  await assert.rejects(client.save(first, pay(1)));
  const second = await client.save(first, pay(2));
  assert.equal(second.pending.dealId, 2);
  offline = false;
  const fresh = makeClient(cfg),
    current = await fresh.restore();
  assert.equal(current.pending.dealId, 2);
  const other = await fresh.discardPayment(current.pending.id);
  assert.equal(other.pending.dealId, 1);
  const pending = await fresh.read();
  assert.equal(pending.pending.status, "missing");
  const completed = await fresh.save(pending, pay(3));
  assert.equal(completed.pending.dealId, 1);
  await assert.rejects(fresh.save(completed, pay(1)));
});
test("04 • общий номер отправляется владельцу без объединения и без новых долгов", () => {
  const db = workdayDemo(),
    id = db.clients[0].id,
    data = { id };
  const next = run({ ...db, actingAs: "Сотрудник" }, "familyReview", data);
  assert.equal(next.familyReviews[0].actor, "Сотрудник");
  assert.equal(next.clients, db.clients);
  assert.equal(next.deals, db.deals);
  assert.equal(run(next, "familyReview", data).familyReviews.length, 1);
  assert.equal(run(next, "resolveFamily", data).familyReviews.length, 0);
  assert.throws(() => run(db, "familyReview", { id: -30 }));
});
