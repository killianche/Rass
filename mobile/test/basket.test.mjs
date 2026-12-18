import { test } from "node:test";
import assert from "node:assert/strict";
import { workdayDemo } from "../src/workday.mjs";
import {
  saveDraft,
  create,
  draftAvailable,
  dealIndex,
  saleLine,
  basketTotal,
  summary,
  record,
} from "../src/store.mjs";

const lines = [
  {
    item: 2,
    product: "iPhone 16",
    unit: "шт.",
    option: "128 ГБ",
    variant: 0,
    qty: 1,
    price: 57000,
    expectedPrice: 60000,
  },
  {
    item: 1,
    product: "Монтаж отопления",
    unit: "м²",
    option: "Базовый",
    variant: 0,
    qty: 2.5,
    price: 3000,
    expectedPrice: 1200,
  },
];
const order = {
  clientId: 1,
  key: "multi",
  lines,
  price: 60000,
  months: 2,
  deposit: 10000,
  pct: 10,
  rows: [
    { date: "2027-01-16", value: 27500 },
    { date: "2027-02-16", value: 27500 },
  ],
};
test("Черновик с товарами сохраняет цены и привязан к составу и клиенту", () => {
  const db = workdayDemo();
  const saved = saveDraft(db, order);
  assert.equal(saved.deals.length, db.deals.length);
  assert.ok(draftAvailable(saved, saved.drafts[0]));
  const payload = { ...order, draftKey: order.key };
  for (const patch of [
    { clientId: 2 },
    { lines: lines.toReversed() },
    { lines: lines.map((x, i) => ({ ...x, price: x.price + (i ? 1 : -1) })) },
  ])
    assert.throws(() => create(saved, { ...payload, ...patch }));
  const next = create(saved, payload);
  assert.equal(next.drafts.length, 0);
  assert.equal(next.deals[0].total, 65000);
  assert.equal(create(next, payload), next);
  assert.throws(() => create(next, { ...payload, clientId: 2 }));
  assert.match(dealIndex(next.deals)[0].search, /монтаж отопления/);
  const updated = structuredClone(saved);
  updated.items.find((i) => i.id === 1).archivedAt = "2026-12-16";
  assert.equal(draftAvailable(updated, updated.drafts[0]), false);
  assert.throws(() => create(updated, payload));
});

test("Указанная цена за единицу должна совпадать с суммой за количество", () => {
  const db = workdayDemo();
  assert.throws(() =>
    create(db, {
      ...order,
      lines: [lines[0], { ...lines[1], unitRate: 2000 }],
    }),
  );
});

test("Платёж за шесть позиций не погашает второй договор того же покупателя", () => {
  const db = workdayDemo();
  function purchase(state, key, ids, months, pct) {
    const goods = ids.map((id) =>
      saleLine(state.items.find((i) => i.id === id)),
    );
    return create(state, {
      clientId: 1,
      key,
      lines: goods,
      price: basketTotal(goods),
      deposit: 10000,
      months,
      pct,
    });
  }
  const first = purchase(db, "six", [1, 2, 3, 4, 5, 6], 6, 15);
  const both = purchase(first, "second", [7, 4], 3, 5);
  const [second, original] = both.deals;
  assert.equal(original.parts.length, 6);
  assert.equal(second.parts.length, 3);
  const event = {
    key: "first-only",
    date: original.start,
    value: original.parts[0],
    method: "Карта",
  };
  const paid = record(both, original.id, event);
  assert.equal(
    summary(paid.deals[1]).rest,
    original.total - original.deposit - event.value,
  );
  assert.deepEqual(paid.deals[0], second);
  assert.throws(() => record(paid, second.id, event));
});
