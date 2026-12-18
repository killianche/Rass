import test from "node:test";
import assert from "node:assert/strict";
import {
  buildNotices,
  preferences,
  syncNotices,
  canDeliver,
  pushPayload,
  quiet,
  clock,
} from "../src/notifications.mjs";
import { day } from "../src/store.mjs";
import { shift } from "../src/workday.mjs";
const deal = {
  id: 1,
  client: "Пример",
  clientId: 5,
  deposit: 0,
  parts: [5000, 5000],
  dates: [day, shift(day, 20)],
  total: 10000,
  events: [],
};
const db = { deals: [deal], items: [] };
const at = (db, now = "10:00") => buildNotices(db, day, now, preferences);
test("100 взносов одного человека • одна сводка, только остаток, сегодня ещё нет просрочки", () => {
  const rows = at({
    ...db,
    deals: Array.from({ length: 100 }, (_, i) => ({
      ...deal,
      id: i + 1,
      events: [{ value: 100, date: day }],
    })),
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].groups[0].clients.length, 1);
  assert.equal(rows[0].groups[0].clients[0].deals.length, 100);
  assert.equal(rows[0].amount, 490000);
  assert.equal(rows[0].groups.length, 1);
  const next = buildNotices(db, shift(day, 1), "09:00", preferences);
  assert.match(next[0].groups[0].label, /просроч/i);
});
test("Обещание • погашение, перенос, чтение и возврат долга", () => {
  const x = {
    ...deal,
    task: {
      date: day,
      time: "15:00",
      since: day,
      amount: 5000,
      key: "k",
      kind: "Обещал заплатить",
    },
    events: [
      { date: day, value: 2000 },
      { key: "k", date: day },
    ],
  };
  const rows = (d) => at({ deals: [d], items: [] });
  const t = rows(x).find((e) => e.kind === "task");
  assert.equal(t.amount, 3000);
  assert(!canDeliver(t, preferences, day, "14:59"));
  assert(canDeliver(t, preferences, day, "15:00"));
  assert.notEqual(
    rows({ ...x, task: { ...x.task, time: "16:00" } }).find(
      (e) => e.kind === "task",
    ).key,
    t.key,
  );
  let saved = syncNotices([], rows(x), day);
  saved = syncNotices(
    saved,
    rows(x),
    day,
    saved.map((e) => e.id),
  );
  assert(saved.every((e) => e.read && e.open));
  saved = syncNotices(
    saved,
    rows({ ...x, events: [{ date: day, value: 5000 }] }),
    day,
  );
  assert(saved.every((e) => !e.open));
  assert(syncNotices(saved, rows(x), day).every((e) => e.open && !e.read));
});
test("Права и пороги • касса доступна отдельно от каталога, услуги исключены", () => {
  const item = {
    id: 2,
    name: "Товар",
    variants: [["Синий", 100]],
    market: { rows: [{ stock: 0, id: "s" }] },
  };
  const staff = (rights) => ({
    ...db,
    member: { id: 2, rights },
    queue: [deal],
    items: [item, { ...item, id: 3, service: true }],
  });
  assert.deepEqual(at(staff(["sales"])), []);
  assert.deepEqual(
    at(staff(["payments"])).map((x) => x.kind),
    ["morning"],
  );
  assert.deepEqual(
    at(staff(["catalog"])).map((x) => x.kind),
    ["stock"],
  );
});
test("Тихие часы, дни работы, время магазина и приватный баннер", () => {
  const row = at(db)[0],
    p = preferences;
  assert(quiet(p, "21:00") && quiet(p, "08:59") && !quiet(p, "09:00"));
  assert(!canDeliver(row, { ...p, days: [0] }, day, "09:00"));
  assert(!canDeliver(row, p, day, "21:00"));
  assert.equal(
    clock("Asia/Tokyo", Date.parse("2026-12-16T23:45:00Z")),
    "08:45",
  );
  const msg = pushPayload({ ...row, id: "opaque" }, "token", 1);
  assert.deepEqual(msg.data, { notice: "opaque" });
  assert(
    !JSON.stringify(msg).includes("Пример") &&
      !JSON.stringify(msg).includes("5000"),
  );
});
test("Напоминание о черновике снимается после оформления, открытие не забывается", () => {
  const draft = { key: "key", buyer: "Пример" };
  const source = { ...db, deals: [], drafts: [draft] };
  const reminder = { key: draft.key, date: day, time: "11:00" };
  const list = buildNotices(source, day, "11:00", preferences, [reminder]);
  assert.equal(list[0].kind, "draft");
  assert(canDeliver(list[0], preferences, day, "11:00"));
  assert(
    !buildNotices({ ...source, drafts: [] }, day, "11:00", preferences, [
      reminder,
    ]).length,
  );
  const [first] = syncNotices([], list, day);
  assert(syncNotices([{ ...first, opened: true }], list, day)[0].opened);
});

test("Чтение заранее не отменяет звонок, просрочка повышает приоритет при отсутствии плана", () => {
  const d = {
    ...deal,
    task: {
      date: day,
      time: "15:00",
      since: day,
      amount: 3000,
      kind: "Звонок",
      key: "a",
    },
  };
  const list = at({ ...db, deals: [d] });
  let rows = syncNotices([], list, day);
  rows = syncNotices(
    rows,
    list,
    day,
    rows.map((x) => x.id),
  );
  assert(rows.every((x) => x.read));
  const after = buildNotices({ ...db, deals: [d] }, day, "15:00");
  assert(!syncNotices(rows, after, day).find((x) => x.kind === "task").read);
  const h = shift(day, 2);
  let early = syncNotices([], buildNotices(db, h, "10:00"), h);
  early = syncNotices(early, buildNotices(db, h, "10:00"), h, [early[0].id]);
  const later = shift(h, 1);
  assert(!syncNotices(early, buildNotices(db, later, "10:00"), later)[0].read);
});
