import { displayPrice, variantRow } from "./market.mjs";

export const statuses = {
  shown: "На витрине",
  hidden: "Скрыто",
  disabled: "Отключено",
  trash: "В корзине",
};
export const actions = {
  show: "Показать на витрине",
  hide: "Скрыть с витрины",
  prices: "Изменить цены",
  disable: "Отключить",
  enable: "Включить",
  trash: "Удалить",
  restore: "Восстановить",
};
export const statusOf = (i) =>
  i.archivedAt ? "trash" : (i.visibility ?? "hidden");
export function applicable(i, op) {
  const state = statusOf(i);
  if (state === "trash") return op === "restore";
  switch (op) {
    case "show":
      return state === "hidden";
    case "hide":
      return state === "shown";
    case "disable":
      return state !== "disabled";
    case "enable":
      return state === "disabled";
    case "prices":
    case "trash":
      return true;
    default:
      return false;
  }
}
export const snapshotItems = (items, price = false) =>
  items.map((i) => ({
    id: i.id,
    version: i.catalogVersion ?? 0,
    revision: i.revision ?? 0,
    ...(price ? { prices: i.variants.map((v) => v[1]) } : {}),
  }));
export const optionalPrice = (i) =>
  i.service && i.unit === "услуга" && i.variants.length === 1;
export function changeStatus(item, op, date) {
  const next = { ...item, catalogVersion: (item.catalogVersion ?? 0) + 1 };
  if (op === "prices") return next;
  next.visibility =
    op === "show" ? "shown" : op === "disable" ? "disabled" : "hidden";
  if (op === "trash") next.archivedAt = date;
  if (op === "restore") delete next.archivedAt;
  return next;
}
export function bulkChange(db, { operation: op, rows }, date) {
  if (
    db.member &&
    (!db.member.rights.includes("catalog") ||
      ["show", "trash", "restore"].includes(op))
  )
    throw Error("Недостаточно прав.");
  if (
    !Object.hasOwn(actions, op) ||
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > db.items.length
  )
    throw Error("Проверьте выбор.");
  const requested = new Map(rows.map((r) => [r.id, r]));
  if (requested.size !== rows.length) throw Error("Позиции повторяются.");
  const changes = [];
  const items = db.items.map((i) => {
    const r = requested.get(i.id);
    if (!r) return i;
    requested.delete(i.id);
    if (
      r.version !== (i.catalogVersion ?? 0) ||
      r.revision !== (i.revision ?? 0)
    )
      throw Error("Изменилась позиция «" + i.name + "». Обновите выбор.");
    if (!applicable(i, op)) return i;
    const next = changeStatus(i, op, date);
    const entry = {
      id: i.id,
      name: i.name,
      from: statusOf(i),
      to: statusOf(next),
    };
    if (op === "prices") {
      if (
        !Array.isArray(r.prices) ||
        r.prices.length !== i.variants.length ||
        r.prices.some(
          (v) =>
            !Number.isSafeInteger(v) ||
            v < 0 ||
            v >= 1e8 ||
            (!v && !optionalPrice(i)),
        )
      )
        throw Error("Проверьте цены · " + i.name);
      if (i.variants.every((v, j) => v[1] === r.prices[j])) return i;
      entry.prices = i.variants
        .map(([name, old], j) => ({ name, old, price: r.prices[j] }))
        .filter((x) => x.old !== x.price);
      next.variants = i.variants.map(([name], j) => [name, r.prices[j]]);
      if (i.market) next.revision++;
    }
    changes.push(entry);
    return next;
  });
  if (requested.size) throw Error("Позиция недоступна. Обновите список.");
  if (!changes.length) throw Error("Нет изменений для сохранения.");
  const log = {
    operation: op,
    date,
    actor: db.actingAs || db.member?.name || db.shop?.owner || "Владелец",
    changes,
  };
  return { ...db, items, catalogLog: [...(db.catalogLog ?? []), log] };
}
// Public preview is a whitelist. Never project internal IDs of variants, SKU, notes or stock.
export function storefront(db) {
  return db.items
    .filter((i) => statusOf(i) === "shown")
    .map((i) => ({
      id: i.id,
      name: i.name,
      photo: i.photo,
      icon: i.icon,
      unit: i.unit,
      service: i.service,
      ...displayPrice(i),
      variants: i.variants.filter(
        (_, v) => variantRow(i, v)?.enabled !== false,
      ),
    }));
}
