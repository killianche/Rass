import { changeStatus } from "./bulk.mjs";
import {
  catalogUpdate,
  availabilityIssue,
  moveStock,
  stamp,
  variantRow,
  negotiable,
} from "./market.mjs";
// The offline preview has a fixed date. Connected clients follow the API business day.
export const demoDay = "2026-12-16";
export let day = demoDay;
export function setBusinessDay(iso) {
  if (!validDate(iso)) throw Error("Некорректная дата сервера.");
  day = iso;
}
export const weekday = () =>
  ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"][new Date(day).getUTCDay()];
export const money = (n) =>
  n.toLocaleString("ru-RU").replace(/[\u00a0\u202f]/g, " ") + " ₽";
export const date = (iso, year = false) =>
  new Date(iso + "T12:00:00Z")
    .toLocaleDateString("ru-RU", {
      timeZone: "UTC",
      day: "numeric",
      month: "long",
      ...(year ? { year: "numeric" } : {}),
    })
    .replace(/\s*г\.$/, "");
export const key = () => Date.now() + "-" + Math.random().toString(36).slice(2);
export function dayAfterMonths(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(
    Date.UTC(
      y,
      m - 1 + n,
      Math.min(d, new Date(Date.UTC(y, m + n, 0)).getUTCDate()),
    ),
  )
    .toISOString()
    .slice(0, 10);
}
const positive = (n, limit = 1e9) =>
  Number.isSafeInteger(n) && n > 0 && n <= limit;
function requireValue(ok, msg, field) {
  if (!ok) {
    const error = Error(msg);
    if (field) error.field = field;
    throw error;
  }
}
export const pricingLabels = {
  base: "От цены",
  balance: "От остатка",
  fixed: "Своя цена",
};
export const availablePricing = (db) => db.pricing ?? ["balance"];
export const priceAllowed = (db, mode = "balance") =>
  availablePricing(db).includes(mode);
export function setPricing(db, enabled) {
  requireValue(
    Array.isArray(enabled) &&
      enabled.length >= 1 &&
      enabled.length <= 3 &&
      new Set(enabled).size === enabled.length &&
      enabled.every(
        (k) => typeof k === "string" && Object.hasOwn(pricingLabels, k),
      ),
    "Выберите хотя бы один способ расчёта.",
  );
  return {
    ...db,
    pricing: Object.keys(pricingLabels).filter((k) => enabled.includes(k)),
  };
}
export function divideTotal(due, months) {
  requireValue(
    Number.isSafeInteger(due) && positive(months, 120) && due >= months,
    "Каждый платёж — минимум 1 ₽.",
    "months",
  );
  const regular = Math.floor(due / months);
  return Array.from({ length: months }, (_, i) =>
    i === months - 1 ? due - regular * i : regular,
  );
}
export function quote(price, deposit, months, pct, pricing = "balance", fixed) {
  requireValue(
    Object.hasOwn(pricingLabels, pricing) && typeof pricing === "string",
    "Проверьте способ расчёта.",
  );
  requireValue(
    pricing === "fixed"
      ? positive(fixed, 2e9) && pct === 0
      : fixed === undefined,
    "Укажите итоговую цену в целых рублях, включая первый платёж.",
    "fixed",
  );

  requireValue(positive(price), "Проверьте цену товара.", "price");
  requireValue(
    Number.isInteger(deposit) &&
      deposit >= 0 &&
      deposit < (pricing === "fixed" ? fixed : price),
    "Первый платёж должен быть меньше цены.",
    "deposit",
  );
  requireValue(
    positive(months, 120),
    "Укажите от 1 до 120 платежей. Каждый платёж — минимум 1 ₽.",
    "months",
  );
  requireValue(
    Number.isFinite(pct) &&
      pct >= 0 &&
      pct <= 100 &&
      Math.round(pct * 100) / 100 === pct,
    "Наценка от 0 до 100%. Допускается до двух знаков после запятой.",
    "percent",
  );
  const base = pricing === "base" ? price : price - deposit;
  const extra =
    pricing === "fixed"
      ? fixed - price
      : Math.floor((base * Math.round(pct * 100) + 5000) / 10000);
  const total = price + extra,
    due = total - deposit;
  return {
    price,
    deposit,
    months,
    pct,
    extra,
    total,
    pricing,
    parts: divideTotal(due, months),
  };
}
// Migrate the demo in place on its next save. Old deals were grouped by name.
export function withClients(db) {
  if (db.clients) return db;
  const sample = [
    "Амир Алиев",
    "Адам Диев",
    "Ирина Белова",
    "Зарина Озова",
    "Тимур Ахриев",
    "Марьям Султанова",
  ];
  const names = [...new Set([...sample, ...db.deals.map((d) => d.client)])];
  const clients = names.map((name, i) => ({
    id: i + 1,
    name,
    phone: i < sample.length ? "+7 000 000 00 0" + (i + 1) : "",
  }));
  return {
    ...db,
    clients,
    deals: db.deals.map((d) => ({
      ...d,
      clientId: names.indexOf(d.client) + 1,
    })),
  };
}
export function phoneKey(raw = "") {
  const digits = raw.replace(/\D/g, "");
  return digits.length === 10 ? "7" + digits : digits.replace(/^8/, "7");
}
export function duplicateClient(db, c) {
  const numbers = [phoneKey(c.phone), phoneKey(c.other)].filter(Boolean);
  return db.clients.find(
    (x) =>
      x.id !== c.id &&
      [phoneKey(x.phone), phoneKey(x.other)].some((p) => numbers.includes(p)),
  );
}
export function archiveEntry(db, { kind, id }, restore) {
  requireValue(
    (kind === "client" || kind === "item") &&
      Number.isSafeInteger(id) &&
      id > 0,
    "Проверьте запись.",
  );
  const key = kind === "client" ? "clients" : "items";
  const row = db[key].find((x) => x.id === id);
  requireValue(
    row && !!row.archivedAt === restore,
    "Список изменился. Обновите данные.",
  );
  if (!restore && kind === "client")
    requireValue(
      !db.deals.some((d) => d.clientId === id && summary(d).rest > 0),
      "Сначала закройте все рассрочки клиента.",
    );
  const next =
    kind === "item" && (row.visibility || row.market)
      ? changeStatus(row, restore ? "restore" : "trash", day)
      : { ...row };
  if (restore) delete next.archivedAt;
  else next.archivedAt = day;
  return { ...db, [key]: db[key].map((x) => (x === row ? next : x)) };
}
export function saveClient(db, c) {
  requireValue(
    !c.archivedAt && !db.clients.some((x) => x.id === c.id && x.archivedAt),
    "Сначала восстановите клиента.",
  );
  const name = c.name.trim(),
    phone = c.phone.trim(),
    other = c.other?.trim() || "";
  requireValue(name, "Укажите имя клиента.");
  const valid = (v) =>
    /^[+\d ()-]+$/.test(v) && /^[78]\d{10}$/.test(v.replace(/\D/g, ""));
  if (c.documentDigits)
    requireValue(
      /^\d{4}$/.test(c.documentDigits),
      "Введите последние четыре цифры документа.",
    );
  if (c.guarantor || c.guarantorPhone || c.relation)
    requireValue(
      c.guarantor?.trim() &&
        valid(c.guarantorPhone || "") &&
        ![phoneKey(phone), phoneKey(other)].includes(
          phoneKey(c.guarantorPhone),
        ),
      "Укажите имя поручителя и отдельный телефон.",
    );
  requireValue(
    valid(phone) && (!other || valid(other)),
    "Проверьте телефон. Пример +7 000 000 00 01.",
  );
  requireValue(phoneKey(phone) !== phoneKey(other), "Укажите другой номер.");
  const clash = duplicateClient(db, c);
  requireValue(
    !clash,
    clash?.archivedAt
      ? "Номер найден в архиве. Обратитесь к администратору."
      : "Этот номер уже есть.",
  );
  requireValue(
    !c.id || db.clients.some((x) => x.id === c.id),
    "Клиент не найден.",
  );
  const previous = db.clients.find((x) => x.id === c.id);
  const hasPassport = !!(c.hasPassport || previous?.hasPassport);
  requireValue(
    !db.shop?.passportRequired || previous || hasPassport,
    "Укажите серию и номер паспорта в разделе «Контакты».",
  );
  const client = {
    ...c,
    ...(hasPassport ? { hasPassport: true } : {}),
    id: c.id ?? Math.max(0, ...db.clients.map((x) => x.id)) + 1,
    name,
    phone,
    other,
  };
  return {
    ...db,
    clients: c.id
      ? db.clients.map((x) => (x.id === c.id ? client : x))
      : [client, ...db.clients],
    deals: c.id
      ? db.deals.map((d) => (d.clientId === c.id ? { ...d, client: name } : d))
      : db.deals,
  };
}
export function validDate(v) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  );
}
export function schedule(terms, first, mode) {
  requireValue(
    validDate(first) && first > day,
    "Первый платёж по графику должен быть после оформления.",
  );
  return terms.parts.map((value, i) => ({
    value,
    date:
      mode === "week"
        ? new Date(Date.parse(first) + i * 7 * 86400000)
            .toISOString()
            .slice(0, 10)
        : dayAfterMonths(first, i),
  }));
}
export function checkRows(terms, rows) {
  requireValue(
    Array.isArray(rows) && rows.length === terms.months,
    "Проверьте число платежей.",
  );
  let prev = day,
    total = terms.deposit;
  for (const row of rows) {
    requireValue(
      validDate(row.date) && row.date > prev,
      row.date === prev && prev !== day
        ? "Дата повторяется. Выберите другой день."
        : "Даты платежей должны идти по порядку после оформления.",
    );
    requireValue(
      positive(row.value, 2e9),
      "Укажите положительную сумму каждого платежа.",
    );
    prev = row.date;
    total += row.value;
  }
  requireValue(
    total === terms.total,
    "Сумма платежей должна составлять " +
      money(terms.total - terms.deposit) +
      ". Расхождение " +
      money(Math.abs(total - terms.total)) +
      ".",
  );
}
export function allocation(d, value, includeUnpaid = false) {
  let left = value;
  return summary(d)
    .rows.filter((r) => r.rest)
    .flatMap((r) => {
      const applied = Math.min(left, r.rest);
      left -= applied;
      return applied || includeUnpaid
        ? [{ ...r, applied, rest: r.rest - applied }]
        : [];
    });
}
export function returnSale(db, id, reason) {
  const d = db.deals.find((x) => x.id === id);
  requireValue(
    d && !d.returned && reason.trim(),
    "Проверьте договор и причину возврата.",
  );
  const returned = { reason: reason.trim(), date: day, paid: summary(d).paid };
  return {
    ...db,
    deals: db.deals.map((x) => (x === d ? { ...d, returned } : x)),
  };
}
export function receiptsByDate(d) {
  return d.events
    .filter((x) => x.value)
    .reverse()
    .sort((a, b) => a.date.localeCompare(b.date));
}
export function summary(d) {
  const receipts = receiptsByDate(d),
    paid = d.deposit + receipts.reduce((n, x) => n + x.value, 0);
  let threshold = 0;
  const rows = d.parts.map((value, i) => {
    const date = d.dates?.[i] ?? dayAfterMonths(d.start, i + 1);
    const rest = Math.min(
      value,
      Math.max(0, (threshold += value) - (paid - d.deposit)),
    );
    let left = threshold;
    const completed = rest
      ? null
      : receipts.find((x) => (left -= x.value) <= 0)?.date;
    return { value, date, rest, completed };
  });
  if (d.returned)
    return { paid: 0, rest: 0, rows, late: 0, overdue: [], next: null, due: 0 };
  const overdue = rows.filter((r) => r.rest && r.date < day),
    late = overdue.reduce((a, b) => a + b.rest, 0);
  const next = rows.find((r) => r.rest);
  return {
    paid,
    rest: d.total - paid,
    rows,
    late,
    overdue,
    next,
    due: late || next?.rest || 0,
  };
}
export function similarPayment(d, { date, value, method }) {
  return !d || !(value > 0)
    ? null
    : d.events.find(
        (e) =>
          e.value === value &&
          e.date === date &&
          (e.method || "Наличные") === (method || "Наличные"),
      );
}
export function correctionDeadline(receipt) {
  let first = receipt;
  while (first?.previous) first = first.previous;
  return Number.isSafeInteger(first?.loggedAt) ? first.loggedAt + 86400000 : 0;
}
export function record(db, id, event) {
  const d = db.deals.find((x) => x.id === id);
  requireValue(
    d &&
      !d.returned &&
      event.key &&
      validDate(event.date) &&
      event.date >= d.start &&
      event.date <= day,
    "Проверьте договор и дату.",
  );
  // Retried requests can refer to the original entry even after a correction.
  for (const deal of db.deals) {
    for (const latest of deal.events) {
      for (let revision = latest; revision; revision = revision.previous) {
        if (revision.key !== event.key) continue;
        const { previous, recorded, actor, loggedAt, ...saved } = revision;
        requireValue(
          deal === d && JSON.stringify(saved) === JSON.stringify(event),
          "Запись уже изменена.",
        );
        return db;
      }
    }
  }
  const old = event.replaces
    ? d.events.find((x) => x.key === event.replaces)
    : null;
  if (event.replaces)
    requireValue(
      old?.value && event.reason?.trim(),
      "Проверьте исходный платёж и укажите причину.",
    );
  if (event.value != null) {
    requireValue(
      Number.isSafeInteger(event.value) &&
        event.value >= (old ? 0 : 1) &&
        event.value <= summary(d).rest + (old?.value || 0) &&
        !event.note,
      "Проверьте сумму и остаток по договору.",
    );
    requireValue(
      !event.method || methods.includes(event.method),
      "Выберите способ получения.",
    );
  } else requireValue(!old && event.note?.trim(), "Введите текст разговора.");
  const restore =
    old &&
    event.value < old.value &&
    db.clients?.some((c) => c.id === d.clientId && c.archivedAt);
  const entry = {
    ...event,
    recorded: day,
    actor: db.actingAs || db.shop?.owner || "Алина",
    loggedAt: Date.now(),
  };
  const events = old
    ? d.events.map((e) => (e === old ? { ...entry, previous: old } : e))
    : [entry, ...d.events];
  const revisions = old
    ? [...new Set([old.date, event.date])].map((date) => {
        const before = db.deals.reduce(
          (v, row) =>
            row.returned?.kind === "void"
              ? v
              : v +
                (row.start === date ? row.deposit : 0) +
                row.events.reduce(
                  (m, e) => m + (e.date === date && e.value ? e.value : 0),
                  0,
                ),
          0,
        );
        return {
          date,
          before,
          after:
            before -
            (old.date === date ? old.value : 0) +
            (event.date === date ? event.value : 0),
          actor: entry.actor,
          loggedAt: entry.loggedAt,
          key: entry.key,
        };
      })
    : [];
  return {
    ...db,
    ...(old
      ? { reportRevisions: [...revisions, ...(db.reportRevisions || [])] }
      : {}),
    ...(restore
      ? {
          clients: archiveEntry(db, { kind: "client", id: d.clientId }, true)
            .clients,
          operations: [
            {
              key: key(),
              id: d.id,
              type: "Исправления",
              title: "Клиент восстановлен из архива",
              reason: "После исправления открыт долг. " + event.reason,
              actor: entry.actor,
              date: day,
              loggedAt: entry.loggedAt,
            },
            ...(db.operations || []),
          ],
        }
      : {}),
    deals: db.deals.map((x) => (x === d ? { ...x, events } : x)),
  };
}
export const methods = ["Наличные", "Перевод", "Карта", "Другое"];
// Cache only derived list data for the current set of contracts and business day.
// A search must not rebuild the full schedule for each row or tab.
export function dealIndex(deals) {
  return deals.map((deal) => {
    const { rest, late, overdue, due, next } = summary(deal);
    const closed = rest === 0;
    const closedOn = closed
      ? (deal.returned?.date ??
        deal.priceChange?.date ??
        deal.events.reduce(
          (last, e) => (e.value > 0 && e.date > last ? e.date : last),
          "",
        ))
      : "";
    return {
      deal,
      closed,
      closedOn,
      late,
      overdueCount: overdue.length,
      next: next?.date,
      shownAmount: closed ? deal.total : due,
      search: [
        deal.client,
        deal.name,
        deal.title,
        deal.id,
        ...(deal.lines ?? []).flatMap((l) => [l.product, l.option]),
      ]
        .join(" ")
        .toLowerCase(),
    };
  });
}

export function exactDealNumber(query) {
  const text = query.trim();
  return text.startsWith("№") ? text.slice(1).trim() : null;
}

export function dealResults(index, clients = [], filter = "open", query = "") {
  const text = query.trim().toLowerCase();
  const number = exactDealNumber(text);
  const digits = /^[+() 0-9-]+$/.test(text) ? phoneKey(text) : "";
  const matched = digits
    ? new Set(
        clients
          .filter((c) =>
            [c.phone, c.other].some((x) => phoneKey(x).includes(digits)),
          )
          .map((c) => c.id),
      )
    : null;
  const list = [];
  let open = 0,
    late = 0;
  for (const row of index) {
    if ((filter === "closed") !== row.closed) continue;
    if (
      number !== null
        ? String(row.deal.id) !== number
        : !row.search.includes(text) && !matched?.has(row.deal.clientId)
    )
      continue;
    if (!row.closed) open++;
    if (row.late > 0) late++;
    if (filter !== "late" || row.late > 0) list.push(row);
  }
  return { list, counts: [open, late] };
}

export function findDeals(db, filter = "open", q = "") {
  return dealResults(dealIndex(db.deals), db.clients, filter, q).list.map(
    (row) => row.deal,
  );
}
export function saveItem(db, item) {
  requireValue(
    !item.archivedAt && !db.items.some((x) => x.id === item.id && x.archivedAt),
    "Сначала восстановите позицию.",
  );
  requireValue(
    item.id === undefined || db.items.some((x) => x.id === item.id),
    "Позиция недоступна.",
  );
  const previous = db.items.find((x) => x.id === item.id);
  const name = item.name.trim();
  requireValue(name && item.variants.length, "Заполните название и цену.");
  const variants = item.variants.map(([label, v]) => [label.trim(), Number(v)]);
  requireValue(
    variants.every(
      ([label, v]) =>
        (label || variants.length === 1) &&
        (positive(v, 99999999) ||
          (item.service &&
            (item.market || previous?.variants[0]?.[1] === 0) &&
            item.unit === "услуга" &&
            item.variants.length === 1 &&
            item.variants[0][1] === 0)),
    ),
    "Укажите название каждого варианта и целую цену в рублях.",
  );
  requireValue(
    new Set(variants.map(([l]) => l.toLowerCase())).size === variants.length,
    "Названия вариантов должны различаться.",
  );
  const updated = {
    ...item,
    ...(previous
      ? {
          catalogVersion: (previous.catalogVersion ?? 0) + 1,
          visibility: previous.visibility ?? "hidden",
        }
      : {}),
    id: item.id ?? Math.max(0, ...db.items.map((x) => x.id)) + 1,
    name,
    variants,
  };
  return {
    ...db,
    ...catalogUpdate(db, updated, day),
    items: item.id
      ? db.items.map((x) => (x.id === item.id ? updated : x))
      : [updated, ...db.items],
  };
}
export const measured = (unit) => ["м²", "м", "час"].includes(unit);
export function validQuantity(qty, unit) {
  if (!Number.isFinite(qty) || qty <= 0 || qty > 99999) return false;
  if (unit === "услуга") return qty === 1;
  return measured(unit)
    ? Math.round(qty * 100) / 100 === qty
    : Number.isInteger(qty);
}
export function quantityInput(text) {
  return /^\d+([.,]\d{1,2})?$/.test(text)
    ? Number(String(text).replace(",", "."))
    : NaN;
}
export function quantityPrice(rate, qty) {
  const scaled = rate * Math.round(qty * 100);
  return Number.isSafeInteger(scaled) ? Math.floor((scaled + 50) / 100) : NaN;
}
export function quantityLabel(qty, unit) {
  if (unit !== "услуга") return String(qty).replace(".", ",") + " " + unit;
  const last = qty % 10,
    teen = qty % 100 >= 11 && qty % 100 <= 14;
  if (!teen && last === 1) return qty + " услуга";
  if (!teen && last >= 2 && last <= 4) return qty + " услуги";
  return qty + " услуг";
}
// The catalog is mutable. Keep the selected variant and its price on each line.
export function saleLine(item, variant = 0, qty = 1, price) {
  const [option, expectedPrice] = item.variants[variant];
  return {
    item: item.id,
    product: item.name,
    ...stamp(item, variant),
    variant,
    option,
    unit: item.unit,
    expectedPrice,
    qty,
    price: price ?? quantityPrice(expectedPrice, qty),
  };
}
export const lineKey = (l) => l.item + ":" + l.variant;
export const basketTotal = (lines) =>
  lines.reduce((sum, l) => sum + l.price, 0);
export const catalogTotal = (l) => quantityPrice(l.expectedPrice, l.qty);
export const canSetPrice = (db) =>
  !db.member || db.member.rights.includes("catalog");
export function basketProblem(db, lines) {
  if (!Array.isArray(lines) || !lines.length)
    return "Выберите хотя бы одну позицию.";
  const seen = new Set();
  const index =
    lines.length > 10 ? new Map(db.items.map((i) => [i.id, i])) : null;
  for (const l of lines) {
    if (!l || !Number.isInteger(l.variant) || seen.has(lineKey(l)))
      return "Проверьте выбранные варианты. Повторите товар через количество.";
    seen.add(lineKey(l));
    const item = index
      ? index.get(l.item)
      : db.items.find((x) => x.id === l.item);
    const v = item?.variants[l.variant];
    if (
      !v ||
      item.archivedAt ||
      item.unit !== l.unit ||
      item.name !== l.product ||
      v[0] !== l.option ||
      v[1] !== l.expectedPrice
    )
      return "Каталог изменился. Проверьте позиции и выберите их заново.";
    const issue = availabilityIssue(item, l);
    if (issue) return issue;
    if (
      !validQuantity(l.qty, l.unit) ||
      (!negotiable(item) && !positive(catalogTotal(l))) ||
      !positive(l.price) ||
      (l.unitRate !== undefined &&
        (!positive(l.unitRate) || quantityPrice(l.unitRate, l.qty) !== l.price))
    )
      return "Проверьте количество и цену каждой позиции.";
    if (
      !canSetPrice(db) &&
      !negotiable(item) &&
      (l.price !== catalogTotal(l) ||
        (l.unitRate !== undefined && l.unitRate !== l.expectedPrice))
    )
      return "Цена установлена магазином.";
  }
  if (!positive(basketTotal(lines)))
    return "Сумма покупки должна быть от 1 до 1 000 000 000 ₽.";
}
function checkBasket(db, a) {
  requireValue(
    a.item === undefined &&
      a.variant === undefined &&
      a.qty === undefined &&
      a.expectedPrice === undefined &&
      a.revision === undefined &&
      a.variantId === undefined &&
      a.sku === undefined &&
      Array.isArray(a.lines) &&
      a.lines.length >= 2,
    "Проверьте состав покупки.",
  );
  const problem = basketProblem(db, a.lines);
  requireValue(!problem, problem);
  requireValue(
    a.price === basketTotal(a.lines),
    "Стоимость позиций изменилась. Проверьте расчёт.",
  );
}
function sameSelection(a, b) {
  if (!a.lines && !b.lines)
    return (
      a.item === b.item &&
      a.variant === b.variant &&
      a.qty === b.qty &&
      a.variantId === b.variantId &&
      a.revision === b.revision &&
      a.sku === b.sku
    );
  return (
    Array.isArray(a.lines) &&
    Array.isArray(b.lines) &&
    a.lines.length === b.lines.length &&
    a.lines.every(
      (l, i) =>
        l.unitRate === b.lines[i]?.unitRate &&
        Object.keys(l).every((k) => l[k] === b.lines[i]?.[k]),
    )
  );
}
function basketName(lines) {
  return lines[0].product + " и ещё " + (lines.length - 1);
}
// A saved draft has no monetary effect. It can only become the original buyer's sale.
export function saveDraft(db, a) {
  const drafts = db.drafts || [];
  requireValue(
    !a.draftKey &&
      a.key &&
      Array.isArray(a.rows) &&
      !db.deals.some((d) => d.key === a.key),
    "Проверьте черновик.",
  );
  const existing = drafts.find((d) => d.key === a.key);
  requireValue(
    !existing ||
      (existing.clientId === a.clientId && sameSelection(existing, a)),
    "Черновик относится к другой продаже.",
  );
  const buyer = db.clients.find((c) => c.id === a.clientId),
    item = db.items.find((i) => i.id === a.item),
    variant = item?.variants[a.variant];
  requireValue(
    buyer && !buyer.archivedAt,
    "Выберите доступного клиента и товар.",
  );
  if (a.lines !== undefined) checkBasket(db, a);
  else {
    const issue = availabilityIssue(item, a);
    requireValue(!issue, issue);
    requireValue(
      item &&
        !item.archivedAt &&
        variant &&
        validQuantity(a.qty, item.unit) &&
        (negotiable(item)
          ? positive(a.price)
          : positive(quantityPrice(variant[1], a.qty))),
      "Выберите доступного клиента и товар.",
    );
  }
  requireValue(priceAllowed(db, a.pricing), "Способ расчёта отключён.");
  checkRows(
    quote(a.price, a.deposit, a.months, a.pct, a.pricing, a.fixed),
    a.rows,
  );
  requireValue(
    a.expectedPrice === undefined || variant[1] === a.expectedPrice,
    "Цена изменилась. Проверьте условия заново.",
  );
  const saved = {
    ...a,
    actor: db.actingAs || db.shop?.owner || "Владелец",
    shopName: db.shop?.name,
    rulesVersion: "rub-04",
    buyer: buyer.name,
    ...(a.lines
      ? { product: basketName(a.lines) }
      : {
          product: item.name,
          option: variant[0],
          catalogPrice: variant[1],
          unit: item.unit,
        }),
    savedOn: day,
  };
  return { ...db, drafts: [saved, ...drafts.filter((d) => d.key !== a.key)] };
}
export function dropDraft(db, key) {
  requireValue(
    db.drafts?.some((d) => d.key === key),
    "Черновик уже закрыт.",
  );
  return { ...db, drafts: db.drafts.filter((d) => d.key !== key) };
}
export function draftAvailable(db, draft) {
  const item = db.items.find((x) => x.id === draft.item),
    variant = item?.variants[draft.variant];
  return !!(
    (!draft.rulesVersion || draft.rulesVersion === "rub-04") &&
    priceAllowed(db, draft.pricing) &&
    db.clients.some((c) => c.id === draft.clientId && !c.archivedAt) &&
    (draft.lines
      ? !basketProblem(db, draft.lines) &&
        basketTotal(draft.lines) === draft.price
      : item &&
        !availabilityIssue(item, draft) &&
        !item.archivedAt &&
        variant &&
        validQuantity(draft.qty, item.unit) &&
        (!draft.unit || item.unit === draft.unit) &&
        item.name === draft.product &&
        variant[0] === draft.option &&
        variant[1] === draft.catalogPrice)
  );
}
export function create(db, a) {
  const buyer = a.clientId
    ? db.clients.find((c) => c.id === a.clientId)
    : db.clients.find((c) => c.name === a.client?.trim());
  requireValue(a.key && buyer, "Выберите клиента.");
  const previous = db.deals.find((d) => d.key === a.key);
  if (previous) {
    requireValue(previous.signature === JSON.stringify(a), "Расчёт изменился.");
    return db;
  }
  requireValue(
    !db.shop?.passportRequired || buyer?.hasPassport,
    "Добавьте паспорт клиента перед оформлением.",
  );
  const draft = db.drafts?.find((x) => x.key === a.key);
  if (a.draftKey || draft) {
    requireValue(
      draft &&
        a.draftKey === a.key &&
        draft.clientId === a.clientId &&
        sameSelection(draft, a) &&
        draftAvailable(db, draft),
      "Черновик изменился. Проверьте клиента и товар.",
    );
  }
  const item = db.items.find((x) => x.id === a.item),
    variant = item?.variants[a.variant];
  requireValue(
    !buyer.archivedAt && !item?.archivedAt,
    "Клиент или позиция в архиве. Сначала восстановите запись.",
  );
  if (a.lines !== undefined) checkBasket(db, a);
  else {
    const issue = availabilityIssue(item, a);
    requireValue(!issue, issue);
    requireValue(
      variant &&
        validQuantity(a.qty, item.unit) &&
        (negotiable(item)
          ? positive(a.price)
          : positive(quantityPrice(variant[1], a.qty))),
      "Выберите позицию, вариант и количество.",
    );
  }
  requireValue(
    priceAllowed(db, a.pricing),
    "Способ расчёта отключён. Выберите доступные условия.",
  );
  requireValue(
    a.expectedPrice === undefined || a.expectedPrice === variant[1],
    "Цена изменилась. Проверьте условия заново.",
  );
  // A negotiated price is the total for the selected quantity, local to this deal.
  const terms = quote(
    a.price ?? quantityPrice(variant[1], a.qty),
    a.deposit,
    a.months,
    a.pct,
    a.pricing,
    a.fixed,
  );
  requireValue(
    a.depositMethod === undefined || methods.includes(a.depositMethod),
    "Укажите способ первого платежа.",
  );
  if (a.rows) checkRows(terms, a.rows);
  const d = {
    ...terms,
    ...(a.rows
      ? { parts: a.rows.map((r) => r.value), dates: a.rows.map((r) => r.date) }
      : {}),
    id: Math.max(124, ...db.deals.map((x) => x.id)) + 1,
    client: buyer.name,
    clientId: buyer.id,
    key: a.key,
    signature: JSON.stringify(a),
    rulesVersion: "rub-04",
    currency: "RUB",
    depositMethod: a.depositMethod,
    buyerAtSale: { id: buyer.id, name: buyer.name, phone: buyer.phone },
    actor: db.actingAs || db.shop?.owner || "Алина",
    loggedAt: Date.now(),
    start: day,
    events: [],
    ...(a.lines
      ? {
          lines: a.lines.map((l) => ({ ...l })),
          name: basketName(a.lines),
          title: basketName(a.lines),
          spec: a.lines.map((l) => l.product).join(", "),
          icon: "box",
        }
      : {
          unit: item.unit,
          quantity: a.qty,
          unitPrice: variant[1],
          variantName: variant[0],
          itemId: a.item,
          ...stamp(item, a.variant),
          name: item.name,
          title: item.name,
          desc: item.desc,
          photo: item.photo,
          icon: item.icon,
          spec: [variant[0], quantityLabel(a.qty, item.unit)]
            .filter(Boolean)
            .join(" · "),
        }),
  };
  const stockLines = (a.lines ?? [a])
    .filter(
      (l) =>
        variantRow(
          db.items.find((i) => i.id === l.item),
          l.variant,
        )?.stock != null,
    )
    .map(({ item, variantId, qty, sku }) => ({ item, variantId, qty, sku }));
  if (stockLines.length) d.stockLines = stockLines;
  return {
    ...(draft ? dropDraft(db, draft.key) : db),
    ...moveStock(db, d, day),
    deals: [d, ...db.deals],
  };
}
export function profile(
  db,
  client,
  clientId = db.clients.find((c) => c.name === client)?.id,
) {
  let good = 0,
    bad = 0,
    late = 0;
  const own = db.deals
    .filter((x) => x.clientId === clientId && !x.returned)
    .map((d) => {
      const s = summary(d);
      for (const r of s.rows) {
        if (!r.rest) {
          if (r.completed <= r.date) good++;
          else bad++;
        } else if (r.date < day) late++;
      }
      return {
        id: d.id,
        shop: "Наш магазин",
        name: d.name,
        month: d.start,
        total: d.total,
        rest: s.rest,
        debt: s.late,
      };
    });
  // Separate, read-only demo summaries. They never enter this shop's books.
  const outside =
    clientId === 1 && (!db.shop || db.demo)
      ? [
          {
            shop: "Дом и уют",
            name: "Диван «Линия»",
            month: "2026-07-01",
            total: 60000,
            rest: 30000,
            debt: 10000,
          },
          {
            shop: "Вектор",
            name: "Кофемашина",
            month: "2026-01-01",
            total: 24000,
            rest: 0,
            debt: 0,
          },
        ]
      : [];
  if (outside.length) {
    good += 6;
    bad++;
    late++;
  }
  const all = [...own, ...outside],
    total = good + bad + late;
  const sum = (field) => all.reduce((n, x) => n + x[field], 0);
  return {
    own,
    all,
    total,
    good,
    bad,
    late,
    score: total ? Math.round((100 * good) / total) : null,
    count: all.length,
    rest: sum("rest"),
    debt: sum("debt"),
    paid: sum("total") - sum("rest"),
    shops: new Set(all.map((x) => x.shop)).size,
  };
}
export function catalog() {
  return [
    [
      "Монтаж отопления",
      "м²",
      "heat",
      "Разводка труб, установка радиаторов и проверка системы. В расширенный вариант входит монтаж тёплого пола. Материалы оплачиваются отдельно.",
      [
        ["Базовый", 1200],
        ["С тёплым полом", 1800],
      ],
    ],
    [
      "iPhone 16",
      "шт.",
      0,
      "Чёрный, новый, в комплекте кабель USB-C.",
      [
        ["128 ГБ", 60000],
        ["256 ГБ", 72000],
      ],
    ],
    [
      "Холодильник LG",
      "шт.",
      3,
      "Три двери, нержавеющая сталь.",
      [["", 78000]],
    ],
    [
      "Установка котла",
      "услуга",
      "tool",
      "Установка и подключение котла.",
      [["", 15000]],
    ],
    [
      "Радиатор",
      "шт.",
      "heat",
      "Алюминиевый, белый.",
      [
        ["6 секций", 4800],
        ["8 секций", 6400],
        ["10 секций", 8000],
      ],
    ],
    ["MacBook Air", "шт.", "laptop", "13″ · 256 ГБ", [["", 98000]]],
    ["Диван «Линия»", "шт.", "sofa", "Бежевый", [["", 54000]]],
  ].map(([name, unit, image, desc, variants], i) => ({
    id: i + 1,
    service: unit !== "шт.",
    unit,
    desc,
    name,
    variants,
    ...(typeof image === "number" ? { photo: image } : { icon: image }),
  }));
}
