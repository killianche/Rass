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
function requireValue(ok, msg) {
  if (!ok) throw Error(msg);
}
export function quote(price, deposit, months, pct) {
  requireValue(positive(price), "Проверьте цену товара.");
  requireValue(
    Number.isInteger(deposit) && deposit >= 0 && deposit < price,
    "Первый взнос должен быть меньше цены.",
  );
  requireValue(
    positive(months, 120) && price - deposit >= months,
    "Укажите от 1 до 120 платежей. Каждый платёж — минимум 1 ₽.",
  );
  requireValue(
    Number.isFinite(pct) &&
      pct >= 0 &&
      pct <= 100 &&
      Math.round(pct * 100) / 100 === pct,
    "Наценка от 0 до 100%. Допускается до двух знаков после запятой.",
  );
  const extra = Math.round(((price - deposit) * Math.round(pct * 100)) / 10000);
  const total = price + extra,
    due = total - deposit;
  return {
    price,
    deposit,
    months,
    pct,
    extra,
    total,
    parts: Array.from(
      { length: months },
      (_, i) => Math.floor(due / months) + (i < due % months ? 1 : 0),
    ),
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
  const next = { ...row };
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
  const client = {
    ...c,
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
    "Первый платёж должен быть после оформления.",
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
      "Даты платежей должны идти по порядку после оформления.",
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
      ".",
  );
}
export function allocation(d, value) {
  let left = value;
  return summary(d)
    .rows.filter((r) => r.rest)
    .flatMap((r) => {
      const applied = Math.min(left, r.rest);
      left -= applied;
      return applied ? [{ ...r, applied, rest: r.rest - applied }] : [];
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
export function summary(d) {
  let receipts = d.events
      .filter((x) => x.value)
      .slice()
      .reverse()
      .sort((a, b) => a.date.localeCompare(b.date)),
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
  return {
    ...db,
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
export function findDeals(db, filter = "open", q = "") {
  const text = q.trim().toLowerCase().replace(/^№\s*/, "");
  const digits = /^[+() 0-9-]+$/.test(text) ? phoneKey(text) : "";
  const matched = digits
    ? new Set(
        (db.clients || [])
          .filter((c) =>
            [c.phone, c.other].some((x) => phoneKey(x).includes(digits)),
          )
          .map((c) => c.id),
      )
    : null;
  return db.deals.filter((d) => {
    const s = summary(d);
    return (
      (filter === "closed"
        ? !s.rest
        : filter === "late"
          ? s.late > 0
          : s.rest > 0) &&
      (matched?.has(d.clientId) ||
        [d.client, d.name, d.title, String(d.id)]
          .join(" ")
          .toLowerCase()
          .includes(text))
    );
  });
}
export function saveItem(db, item) {
  requireValue(
    !item.archivedAt && !db.items.some((x) => x.id === item.id && x.archivedAt),
    "Сначала восстановите позицию.",
  );
  const name = item.name.trim();
  requireValue(name && item.variants.length, "Заполните название и цену.");
  const variants = item.variants.map(([label, v]) => [label.trim(), Number(v)]);
  requireValue(
    variants.every(
      ([label, v]) => (label || variants.length === 1) && positive(v, 99999999),
    ),
    "Укажите название каждого варианта и целую цену в рублях.",
  );
  requireValue(
    new Set(variants.map(([l]) => l.toLowerCase())).size === variants.length,
    "Названия вариантов должны различаться.",
  );
  const updated = {
    ...item,
    id: item.id ?? Math.max(0, ...db.items.map((x) => x.id)) + 1,
    name,
    variants,
  };
  return {
    ...db,
    items: item.id
      ? db.items.map((x) => (x.id === item.id ? updated : x))
      : [updated, ...db.items],
  };
}
export function quantityLabel(qty, unit) {
  if (unit !== "услуга") return qty + " " + unit;
  const last = qty % 10,
    teen = qty % 100 >= 11 && qty % 100 <= 14;
  if (!teen && last === 1) return qty + " услуга";
  if (!teen && last >= 2 && last <= 4) return qty + " услуги";
  return qty + " услуг";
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
      (existing.clientId === a.clientId &&
        existing.item === a.item &&
        existing.variant === a.variant &&
        existing.qty === a.qty),
    "Черновик относится к другой продаже.",
  );
  const buyer = db.clients.find((c) => c.id === a.clientId),
    item = db.items.find((i) => i.id === a.item),
    variant = item?.variants[a.variant];
  requireValue(
    buyer &&
      !buyer.archivedAt &&
      item &&
      !item.archivedAt &&
      variant &&
      positive(a.qty, 100000),
    "Выберите доступного клиента и товар.",
  );
  checkRows(quote(a.price, a.deposit, a.months, a.pct), a.rows);
  const saved = {
    ...a,
    buyer: buyer.name,
    product: item.name,
    option: variant[0],
    catalogPrice: variant[1],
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
    db.clients.some((c) => c.id === draft.clientId && !c.archivedAt) &&
    item &&
    !item.archivedAt &&
    variant &&
    item.name === draft.product &&
    variant[0] === draft.option &&
    variant[1] === draft.catalogPrice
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
  const draft = db.drafts?.find((x) => x.key === a.key);
  if (a.draftKey || draft) {
    requireValue(
      draft &&
        a.draftKey === a.key &&
        draft.clientId === a.clientId &&
        draft.item === a.item &&
        draft.variant === a.variant &&
        draft.qty === a.qty &&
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
  requireValue(
    variant && positive(a.qty, 100000),
    "Выберите позицию, вариант и количество.",
  );
  // A negotiated price is the total for the selected quantity, local to this deal.
  const terms = quote(
    a.price ?? variant[1] * a.qty,
    a.deposit,
    a.months,
    a.pct,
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
    rulesVersion: "rub-1",
    currency: "RUB",
    unit: item.unit,
    quantity: a.qty,
    unitPrice: variant[1],
    variantName: variant[0],
    itemId: a.item,
    buyerAtSale: { id: buyer.id, name: buyer.name, phone: buyer.phone },
    actor: db.actingAs || db.shop?.owner || "Алина",
    loggedAt: Date.now(),
    start: day,
    events: [],
    name: item.name,
    title: item.name,
    desc: item.desc,
    photo: item.photo,
    icon: item.icon,
    spec: [variant[0], quantityLabel(a.qty, item.unit)]
      .filter(Boolean)
      .join(" · "),
  };
  return {
    ...(draft ? dropDraft(db, draft.key) : db),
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
