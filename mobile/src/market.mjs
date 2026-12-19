// Names and reference values are suggestions. Sellable combinations belong to the shop.
import profiles from "./models.mjs";
export const normalize = (s) =>
  String(s ?? "")
    .trim()
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/\s+/g, " ");
const modelIndex = new Map(
  Object.entries(profiles).map(([name, p]) => [normalize(name), p]),
);
// Model codes, storage and finishes: https://support.apple.com/en-us/108044
export function reference(name, field) {
  return modelIndex.get(normalize(name).replace(/^apple /, ""))?.[field] ?? [];
}
export const matches = (query, ...parts) => {
  const haystack = normalize(parts.flat().join(" "));
  return normalize(query)
    .split(" ")
    .every((q) => haystack.includes(q));
};
export const categoryOf = (item) =>
  item.service ? "Услуги" : item.market?.category || "Товары";
export const variantRow = (item, v) => item?.market?.rows[v];
export const negotiable = (item) =>
  !!item?.service && item.unit === "услуга" && item.variants[0][1] === 0;
export function available(item, v, n = 1) {
  const row = variantRow(item, v);
  return (
    !!item?.variants[v] &&
    !item.archivedAt &&
    item.visibility !== "disabled" &&
    row?.enabled !== false &&
    (row?.stock == null || row.stock >= n)
  );
}
export function displayPrice(item) {
  const active = item.variants.filter((x, i) => available(item, i));
  const prices = (
    active.length
      ? active
      : item.variants.filter((x, i) => variantRow(item, i)?.enabled !== false)
  ).map((v) => v[1]);
  const price = Math.min(...prices);
  return { price, from: Math.max(...prices) > price, empty: !active.length };
}
export const matchRow = (item, v, q) =>
  matches(
    q,
    item.name,
    categoryOf(item),
    item.market?.category,
    item.market?.model,
    item.variants[v][0],
    variantRow(item, v)?.sku,
  );
export function findVariant(item, q = "") {
  let best = -1;
  const query = normalize(q);
  for (let v = 0; v < item.variants.length; v++) {
    const row = variantRow(item, v);
    if (row?.enabled === false || (query && !matchRow(item, v, query)))
      continue;
    if (query && normalize(row?.sku) === query) return v;
    if (
      best < 0 ||
      Number(available(item, v)) > Number(available(item, best)) ||
      (available(item, v) === available(item, best) &&
        item.variants[v][1] < item.variants[best][1])
    )
      best = v;
  }
  return best;
}
export function searchCatalog(
  items,
  query = "",
  category = "",
  order = 0,
  trash = false,
) {
  const result = items.filter(
    (i) =>
      !!i.archivedAt === trash &&
      (!category || categoryOf(i) === category) &&
      (!normalize(query) || findVariant(i, query) >= 0),
  );
  if (!order) return result;
  if (order === 3)
    return result.sort((a, b) => {
      const script = (name) => (/^[а-яё]/i.test(name) ? 1 : 0);
      return (
        script(a.name) - script(b.name) || a.name.localeCompare(b.name, "ru")
      );
    });
  const prices = new Map(result.map((i) => [i, displayPrice(i).price]));
  return result.sort((a, b) => {
    let x = prices.get(a),
      y = prices.get(b);
    return !x || !y ? Number(!x) - Number(!y) : order === 1 ? x - y : y - x;
  });
}
function check(ok, message = "Проверьте характеристики и варианты.") {
  if (!ok) throw Error(message);
}
const validText = (s) => typeof s === "string" && s.trim() && s.length <= 100;
export function combinations(fields) {
  check(Array.isArray(fields) && fields.length <= 16);
  let count = 1;
  const names = new Set();
  for (const field of fields) {
    check(Array.isArray(field) && field.length >= 2 && field.every(validText));
    const [name, ...values] = field.map(normalize);
    check(
      !names.has(name) && new Set(values).size === values.length,
      "Характеристики и значения не должны повторяться.",
    );
    names.add(name);
    count *= values.length;
    check(
      count <= 1000,
      "Больше 1 000 сочетаний. Уберите лишние значения или разделите товар.",
    );
  }
  return fields.reduce(
    (rows, [, ...values]) => rows.flatMap((r) => values.map((x) => [...r, x])),
    [[]],
  );
}
export const combinationLabel = (values) => values.join(" · ");
export function stamp(item, v) {
  const row = variantRow(item, v);
  return row
    ? { revision: item.revision, variantId: row.id, sku: row.sku }
    : {};
}
export function availabilityIssue(item, line) {
  const v = line.variant,
    row = variantRow(item, v);
  if (
    !item ||
    item.archivedAt ||
    item.visibility === "disabled" ||
    !item.variants[v] ||
    row?.enabled === false
  )
    return "Позиция недоступна. Выберите другой вариант.";
  if (
    (row &&
      (line.variantId !== row.id ||
        line.sku !== row.sku ||
        line.revision !== item.revision ||
        line.expectedPrice !== item.variants[v][1])) ||
    (!row &&
      (line.variantId !== undefined ||
        line.revision !== undefined ||
        line.sku !== undefined))
  )
    return "Каталог изменился. Выберите позицию заново.";
  if (row?.stock != null && line.qty > row.stock)
    return row.stock
      ? "В наличии только " + row.stock + " шт."
      : "Нет в наличии.";
}
function movement(db, item, row, delta, date, reason, dealId) {
  return {
    itemId: item.id,
    variantId: row.id,
    sku: row.sku,
    name: item.name,
    delta,
    stock: row.stock,
    date,
    reason,
    dealId,
    actor: db.actingAs || db.member?.name || db.shop?.owner || "Владелец",
  };
}
export function catalogUpdate(db, updated, date) {
  const old = db.items.find((x) => x.id === updated.id);
  const m = updated.market;
  if (!m && !old?.market) {
    check(updated.revision === undefined);
    return {};
  }
  check(
    m &&
      validText(m.category) &&
      Object.keys(m).every((k) =>
        ["fields", "category", "rows", "model"].includes(k),
      ) &&
      (!("model" in m) ||
        (typeof m.model === "string" && m.model.length <= 140)),
  );
  check(
    old?.revision === updated.revision,
    "Карточка изменилась. Откройте её заново.",
  );
  const revision = (old?.revision ?? 0) + 1;
  check(
    typeof updated.service === "boolean" &&
      (updated.service ? updated.unit !== "шт." : updated.unit === "шт."),
  );
  check(!old?.market || old.service === updated.service);
  check(Array.isArray(m.rows) && m.rows.length === updated.variants.length);
  const combos = combinations(m.fields);
  check(!m.fields.length || combos.length === m.rows.length);
  if (updated.service)
    check(
      !m.fields.length &&
        (!updated.variants.some((v) => !v[1]) ||
          (updated.variants.length === 1 && updated.unit === "услуга")),
    );
  const known = new Map((old?.market?.rows ?? []).map((r) => [r.id, r]));
  const used = new Set(),
    taken = new Set();
  for (const i of db.items)
    if (i.id !== updated.id)
      for (const r of i.market?.rows ?? []) taken.add(normalize(r.sku));
  const outstanding = new Set(
    db.deals
      .filter((d) => !d.returned)
      .flatMap((d) => d.stockLines?.map((l) => l.variantId) ?? []),
  );
  const log = [];
  const rows = m.rows.map((r, index) => {
    check(
      r &&
        typeof r === "object" &&
        Object.keys(r).every((k) =>
          ["id", "sku", "stock", "enabled"].includes(k),
        ),
    );
    const prev = known.get(r.id);
    check(
      r.id === undefined || (prev && !used.has(r.id)),
      "Проверьте идентификатор варианта.",
    );
    if (prev) used.add(r.id);
    const id = prev?.id ?? [updated.id, revision, index + 1].join("-");
    check(r.sku === undefined || typeof r.sku === "string");
    const sku = r.sku?.trim() || "R-" + id;
    check(
      validText(sku) && !taken.has(normalize(sku)),
      "Укажите уникальный артикул для каждого варианта.",
    );
    taken.add(normalize(sku));
    check(r.enabled === undefined || typeof r.enabled === "boolean");
    check(
      r.stock === null ||
        (!updated.service &&
          Number.isSafeInteger(r.stock) &&
          r.stock >= 0 &&
          r.stock <= 999999999),
      "Остаток должен быть целым и неотрицательным.",
    );
    check(
      updated.variants[index][0].length < 300 &&
        (!m.fields.length ||
          updated.variants[index][0] === combinationLabel(combos[index])),
    );
    check(
      !outstanding.has(id) || r.stock !== null,
      "Есть продажи с возможностью возврата. Оставьте складской учёт включённым.",
    );
    const row = { id, sku, stock: r.stock, enabled: r.enabled !== false };
    if ((prev?.stock ?? null) !== row.stock)
      log.push(
        movement(
          db,
          updated,
          row,
          (row.stock ?? 0) - (prev?.stock ?? 0),
          date,
          row.stock == null
            ? "Учёт выключен"
            : prev?.stock == null
              ? "Начальный остаток"
              : "Корректировка",
        ),
      );
    return row;
  });
  check(
    rows.some((r) => r.enabled),
    "Оставьте хотя бы один доступный вариант.",
  );
  for (const r of known.values()) {
    if (!used.has(r.id))
      check(
        !r.stock && !outstanding.has(r.id),
        "По варианту есть остаток или продажа. Оставьте его и выключите для продажи.",
      );
  }
  updated.revision = revision;
  updated.market = { ...m, category: m.category.trim(), rows };
  return log.length ? { stockLog: [...(db.stockLog || []), ...log] } : {};
}
// Only a committed sale changes inventory. Never mutate a cached shop, including on errors.
export function moveStock(db, deal, date, back = false) {
  const lines = deal.stockLines;
  if (!lines?.length) return {};
  const changes = new Map(lines.map((l) => [l.variantId, l]));
  const log = [];
  const items = db.items.map((item) => {
    if (!item.market || !lines.some((l) => l.item === item.id)) return item;
    const rows = item.market.rows.map((row) => {
      const l = changes.get(row.id);
      if (!l) return row;
      const delta = back ? l.qty : -l.qty;
      check(
        row.stock !== null,
        "Включите учёт для возврата по артикулу " + row.sku,
      );
      const next = { ...row, stock: row.stock + delta };
      check(
        Number.isSafeInteger(next.stock) && next.stock >= 0,
        "Недостаточно товара.",
      );
      log.push(
        movement(
          db,
          item,
          next,
          delta,
          date,
          back ? "Возврат" : "Продажа",
          deal.id,
        ),
      );
      return next;
    });
    return {
      ...item,
      revision: item.revision + 1,
      market: { ...item.market, rows },
    };
  });
  check(log.length === lines.length, "Проверьте состав договора.");
  return { items, stockLog: [...(db.stockLog || []), ...log] };
}
