import test from "node:test";
import assert from "node:assert/strict";
import { quote, allocation, create, draftAvailable } from "../src/store.mjs";
import { applyCommand } from "../src/commands.mjs";
import { workdayDemo } from "../src/workday.mjs";
const enabled = (db, list) =>
  applyCommand(db, { type: "pricing", data: { enabled: list } });
test("05.03 • три цены и первый взнос учитываются по одному разу", () => {
  for (const [pricing, pct, fixed, total, part] of [
    ["base", 30, undefined, 130000, 11000],
    ["balance", 30, undefined, 124000, 10400],
    ["fixed", 0, 125000, 125000, 10500],
  ]) {
    const q = quote(100000, 20000, 10, pct, pricing, fixed);
    assert.equal(q.total, total);
    assert.deepEqual(q.parts, Array(10).fill(part));
    assert.equal(q.extra, total - 100000);
    assert.equal(
      quote(100000, 30000, 10, pct, pricing, fixed).total,
      pricing === "balance" ? 121000 : total,
    );
  }
  assert.deepEqual(quote(10000, 0, 3, 0).parts, [3333, 3333, 3334]);
  assert.throws(() => quote(5, 0, 6, 0));
  assert.throws(() => quote(10000, 2000.5, 6, 0));
  assert.throws(() => quote(10000, 0, 6, 2, "fixed", 11200));
  assert.equal(quote(10000, 0, 6, 0, "fixed", 9999).total, 9999);
  assert.throws(() => quote(10000, 0, 6, 0, "base", 19000));
});
test("05.03 • только разрешённые способы магазина, старые продажи неизменны", () => {
  const db = workdayDemo(),
    before = JSON.stringify(db.deals);
  for (const set of [[], ["x"], ["fixed", "fixed"]])
    assert.throws(() => enabled(db, set));
  const a = {
    key: "newqu",
    clientId: db.clients[0].id,
    item: db.items[0].id,
    variant: 0,
    qty: 1,
    price: 100000,
    deposit: 20000,
    months: 10,
    pct: 30,
    pricing: "base",
  };
  assert.throws(() => create(db, a));
  const other = enabled(db, ["base", "fixed"]);
  assert.throws(() => create(other, { ...a, pricing: "balance" }));
  assert.throws(() => create(other, { ...a, pricing: undefined }));
  const sold = create(other, a);
  assert.equal(sold.deals[0].total, 130000);
  assert.equal(sold.deals[0].pricing, "base");
  const switched = enabled(sold, ["balance"]);
  assert.equal(switched.deals[0].total, 130000);
  assert(
    !draftAvailable(switched, {
      ...a,
      product: db.items[0].name,
      option: db.items[0].variants[0][0],
      catalogPrice: db.items[0].variants[0][1],
    }),
  );
  assert.equal(JSON.stringify(db.deals), before);
});
test("05.03 • 15 000 гасят старый срок и часть следующего", () => {
  const d = {
    parts: [10000, 10000, 10000],
    dates: ["2026-12-10", "2027-01-10", "2027-02-10"],
    total: 30000,
    deposit: 0,
    events: [],
  };
  assert.deepEqual(
    allocation(d, 15000, true).map((r) => [r.applied, r.rest]),
    [
      [10000, 0],
      [5000, 5000],
      [0, 10000],
    ],
  );
});
test("05.03 • количество по единице измерения и округление половины рубля", () => {
  const db = workdayDemo(),
    a = {
      key: "area",
      clientId: db.clients[0].id,
      item: db.items[0].id,
      variant: 0,
      qty: 12.5,
      deposit: 0,
      months: 3,
      pct: 0,
    };
  db.items[0] = {
    ...db.items[0],
    variants: [["", 1201]],
    unit: "м²",
    service: true,
  };
  const d = create(db, a).deals[0];
  assert.equal(d.total, 15013);
  assert.deepEqual(d.parts, [5004, 5004, 5005]);
  for (const qty of [12.501, 0, -1, 100000])
    assert.throws(() => create(db, { ...a, qty }));
  for (const unit of ["шт.", "точку", "услуга"]) {
    db.items[0].unit = unit;
    assert.throws(() => create(db, a));
  }
  assert.throws(() => create(db, { ...a, qty: 2 }));
});
test("05.03 • из 63 наборов прав 47 допустимы и 16 требуют записи платежей", async () => {
  const { editStaff, rightsList } = await import("../src/team.mjs");
  let count = 0;
  for (let mask = 1; mask < 64; mask++) {
    const rights = rightsList.filter((_, i) => mask & (1 << i));
    const save = () =>
      editStaff(
        { staff: [{ id: 1, login: "test", rights: [] }] },
        { id: 1, rights },
      );
    if (rights.includes("correctOwn") && !rights.includes("payments"))
      assert.throws(save);
    else {
      assert.deepEqual(save().staff[0].rights, rights);
      count++;
    }
  }
  assert.equal(count, 47);
});
