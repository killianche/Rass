import { test } from "node:test";
import assert from "node:assert/strict";
import { initial } from "./legacy.mjs";
import {
  saveItem,
  create,
  saleLine,
  saveDraft,
  draftAvailable,
  quote,
  schedule,
} from "../src/store.mjs";
import { closeDeal } from "../src/lifecycle.mjs";
import {
  combinations,
  findVariant,
  searchCatalog,
  reference,
} from "../src/market.mjs";
const product = {
  name: "Телефон",
  unit: "шт.",
  service: false,
  variants: [
    ["Белый", 20000],
    ["Чёрный", 30000],
  ],
  market: {
    category: "Смартфоны",
    fields: [["Цвет", "Белый", "Чёрный"]],
    rows: [
      { stock: 0, sku: "p-1" },
      { stock: 1, sku: "p-2" },
    ],
  },
};
const base = () => saveItem(initial(), structuredClone(product));
const data = { clientId: 1, months: 6, deposit: 1000, pct: 10, key: "sale" };
test("Каталог • поиск в одной комбинации, порядок, подсказки и уникальность", () => {
  const db = base(),
    item = db.items[0];
  assert.equal(
    combinations([
      ["Цвет", "Чёрный", "Розовый"],
      ["Память", "128 ГБ", "256 ГБ"],
    ]).length,
    4,
  );
  assert.throws(() => combinations([["Поле", "Белый", " белый "]]));
  assert.equal(findVariant(item, ""), 1);
  assert.equal(findVariant(item, "телефон P-1"), 0);
  assert.equal(findVariant(item, "белый p-2"), -1);
  assert.equal(searchCatalog(db.items, "P-2")[0], item);
  assert.equal(reference("iPhone 16", "Память").length, 3);
  assert.throws(() => saveItem(db, product));
});
test("Склад • один вариант, повтор, черновик и возврат после архива", () => {
  const db = base(),
    item = db.items[0],
    line = saleLine(item, 1);
  const a = {
    ...data,
    item: line.item,
    variant: 1,
    qty: 1,
    price: 30000,
    expectedPrice: 30000,
    sku: line.sku,
    revision: line.revision,
    variantId: line.variantId,
  };
  assert.throws(() => create(db, { ...a, qty: 2 }));
  assert.throws(() => create(db, { ...a, variantId: "forged" }));
  const draft = saveDraft(db, {
    ...a,
    key: "draft",
    rows: schedule(quote(30000, 1000, 6, 10), "2027-01-16", "month"),
  });
  assert.equal(draft.items[0].market.rows[1].stock, 1);
  const sold = create(draft, a);
  assert.equal(sold.items[0].market.rows[1].stock, 0);
  assert.equal(draftAvailable(sold, sold.drafts[0]), false);
  assert.equal(create(sold, a), sold);
  assert.throws(() => create(sold, { ...a, key: "again" }));
  assert.throws(() => saveItem(sold, item));
  const off = structuredClone(sold.items[0]);
  off.market.rows[1].stock = null;
  assert.throws(() => saveItem(sold, off));
  sold.items[0].archivedAt = "2026-12-18";
  const back = closeDeal(sold, sold.deals[0].id, {
    kind: "return",
    confirmed: true,
    reason: "Возврат",
    method: "Карта",
  });
  assert.equal(back.items[0].market.rows[1].stock, 1);
  assert.equal(back.deals[0].sku, "p-2");
  assert.equal(back.stockLog.at(-1).delta, 1);
});
test("Склад • смешанный договор с услугой по договорённости, всё или ничего", () => {
  const db = saveItem(base(), {
    name: "Монтаж",
    service: true,
    unit: "услуга",
    variants: [["", 0]],
    market: { category: "Отопление", fields: [], rows: [{ stock: null }] },
  });
  const lines = [saleLine(db.items[0], 0, 1, 3000), saleLine(db.items[1], 1)];
  assert.throws(() =>
    create(db, {
      ...data,
      lines: [lines[0], saleLine(db.items[1], 0)],
      price: 23000,
    }),
  );
  const sold = create(db, { ...data, lines, price: 33000 });
  assert.equal(sold.items[1].market.rows[1].stock, 0);
  assert.equal(sold.items[0].market.rows[0].stock, null);
  assert.equal(sold.stockLog.filter((x) => x.dealId).length, 1);
});

test("Каталог • смешанный выбор, версии, восстановление и цены по вариантам", async () => {
  const { bulkChange, snapshotItems, storefront } =
    await import("../src/bulk.mjs");
  const db = base(),
    [phone, second, third] = db.items;
  const apply = (state, operation, items) =>
    bulkChange(state, { operation, rows: snapshotItems(items) }, "2026-12-18");
  const disabled = apply(db, "disable", [phone]);
  const order = { ...data, ...saleLine(phone, 1) };
  assert.throws(() => create(disabled, order));
  const shown = apply(disabled, "show", disabled.items.slice(0, 2));
  assert.deepEqual(
    storefront(shown).map((i) => i.id),
    [second.id],
  );
  assert(!("desc" in storefront(shown)[0]));
  const restored = apply(shown, "enable", [shown.items[0]]);
  assert.equal(restored.items[0].visibility, "hidden");
  const sold = create(restored, { ...data, ...saleLine(restored.items[0], 1) });
  const changes = snapshotItems(sold.items.slice(0, 2), true);
  changes[0].prices = [50000, 70000];
  changes[1].prices[0] = -1;
  assert.throws(() =>
    bulkChange(sold, { operation: "prices", rows: changes }, "2026-12-18"),
  );
  assert.equal(sold.items[0].variants[1][1], 30000);
  changes[1].prices[0] = 8100;
  const updated = bulkChange(
    sold,
    { operation: "prices", rows: changes },
    "2026-12-18",
  );
  assert.equal(updated.deals[0].price, 30000);
  assert.equal(updated.items[0].variants[1][1], 70000);
  assert.throws(() =>
    bulkChange(updated, { operation: "prices", rows: changes }, "2026-12-18"),
  );
  const trash = apply(updated, "trash", updated.items.slice(0, 2));
  assert.equal(storefront(trash).length, 0);
  const back = apply(trash, "restore", trash.items.slice(0, 2));
  assert.equal(back.items[1].visibility, "hidden");
  assert.equal(back.items[1].archivedAt, undefined);
  assert.equal(back.items[2], third);
  assert.equal(back.catalogLog.at(-1).changes.length, 2);
});
