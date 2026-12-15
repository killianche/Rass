// The owner's examples share this business date. All records live in the local demo.
export const day = "2026-12-14";
export const rates = {
  Стандарт: { 3: 8, 6: 15, 9: 20, 12: 25 },
  "Без наценки": { 3: 0, 6: 0 },
  Техника: { 6: 12, 12: 22 },
};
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
    "Укажите от 1 до 120 месяцев. Взнос за месяц — минимум 1 ₽.",
  );
  requireValue(
    Number.isFinite(pct) && pct >= 0 && pct <= 100,
    "Наценка от 0 до 100%.",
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
export function summary(d) {
  let receipts = d.events
      .filter((x) => x.value)
      .slice()
      .reverse(),
    paid = d.deposit + receipts.reduce((n, x) => n + x.value, 0);
  let threshold = 0;
  const rows = d.parts.map((value, i) => {
    const date = dayAfterMonths(d.start, i + 1);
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
export function record(db, id, event) {
  const d = db.deals.find((x) => x.id === id);
  requireValue(
    d && event.date === day && event.key,
    "Проверьте договор и дату.",
  );
  const last = d.events.find((x) => x.key === event.key);
  if (last) {
    requireValue(
      event.value === last.value && event.note === last.note,
      "Запись уже изменена.",
    );
    return db;
  }
  if (event.value != null)
    requireValue(
      positive(event.value, summary(d).rest) && !event.note,
      "Проверьте сумму и остаток по договору.",
    );
  else requireValue(event.note?.trim(), "Введите текст разговора.");
  return {
    ...db,
    deals: db.deals.map((x) =>
      x === d ? { ...x, events: [event, ...x.events] } : x,
    ),
  };
}
export function findDeals(db, filter = "open", q = "") {
  const text = q.trim().toLowerCase().replace(/^№\s*/, "");
  return db.deals.filter((d) => {
    const s = summary(d);
    return (
      (filter === "closed"
        ? !s.rest
        : filter === "late"
          ? s.late > 0
          : s.rest > 0) &&
      [d.client, d.name, d.title, String(d.id)]
        .join(" ")
        .toLowerCase()
        .includes(text)
    );
  });
}
export function saveItem(db, item) {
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
export function create(db, a) {
  requireValue(a.key && a.client.trim(), "Выберите клиента.");
  const previous = db.deals.find((d) => d.key === a.key);
  if (previous) {
    requireValue(previous.signature === JSON.stringify(a), "Расчёт изменился.");
    return db;
  }
  const item = db.items.find((x) => x.id === a.item),
    variant = item?.variants[a.variant];
  requireValue(
    variant && positive(a.qty, 100000),
    "Выберите позицию, вариант и количество.",
  );
  const terms = quote(variant[1] * a.qty, a.deposit, a.months, a.pct);
  const d = {
    ...terms,
    id: Math.max(124, ...db.deals.map((x) => x.id)) + 1,
    client: a.client.trim(),
    key: a.key,
    signature: JSON.stringify(a),
    start: day,
    events: [],
    name: item.name,
    title: item.name,
    desc: item.desc,
    photo: item.photo,
    icon: item.icon,
    spec: [variant[0], a.qty + " " + item.unit].filter(Boolean).join(" · "),
  };
  return { ...db, deals: [d, ...db.deals] };
}
export function profile(db, client) {
  let good = 0,
    bad = 0,
    late = 0;
  const own = db.deals
    .filter((x) => x.client === client)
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
    client === "Амир Алиев"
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
export function initial() {
  const items = [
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
  function seed(
    id,
    client,
    name,
    rate,
    start,
    count = 3,
    deposit = 0,
    extra = 0,
    details = {},
  ) {
    const total = deposit + rate * 6;
    const events = Array.from({ length: count }, (_, j) => ({
      value: rate,
      date: dayAfterMonths(start, count - j),
      key: id + "-" + j,
    }));
    return {
      id,
      client,
      name,
      title: name,
      price: total - extra,
      start,
      parts: Array(6).fill(rate),
      deposit,
      extra,
      total,
      events,
      ...details,
    };
  }
  const amir = "Амир Алиев",
    adam = "Адам Диев";
  const deals = [
    seed(124, amir, "iPhone 16", 5000, "2026-08-10", 3, 15000, 5000, {
      title: "Apple iPhone 16",
      photo: 0,
      spec: "128 ГБ · Чёрный",
      desc: "Новый, в заводской упаковке. В комплекте телефон и кабель USB-C.",
      code: "IP16-128-BK",
      serial: "DEMO-016-0124",
    }),
    seed(123, "Ирина Белова", "Холодильник", 3500, "2026-07-12", 3, 0, 0, {
      photo: 3,
    }),
    seed(121, adam, "MacBook Air", 12000, "2026-08-14", 3, 0, 0, {
      icon: "laptop",
    }),
    seed(120, "Лейла Осмиева", "Диван", 3500, "2026-08-14", 3, 0, 0, {
      icon: "sofa",
    }),
    seed(119, "Тимур Ахриев", "Телевизор", 8000, "2026-08-15"),
    seed(118, "Зарина Озова", "Кофемашина", 3000, "2026-08-18"),
    seed(122, adam, "Холодильник LG", 12000, "2026-08-14", 3, 6000, 6000, {
      photo: 3,
      title:
        "Холодильник LG LF21G6201S French Door Counter-Depth MAX, нержавеющая сталь",
      spec: "3 двери · Стальной",
      desc: "Новый, три двери, нижняя морозильная камера.",
      code: "LF21G6201S",
    }),
    ...[
      "Анна",
      "Руслан",
      "Алина",
      "Ева",
      "Тимур",
      "Ася",
      "Роман",
      "Милана",
      "Амина",
      "Егор",
      "Александр",
    ].map((n, i) =>
      seed(
        117 - i,
        n,
        ["Телевизор", "Диван", "Ноутбук"][i % 3],
        2000 + i * 500,
        "2026-08-" + (19 + i),
      ),
    ),
    seed(90, amir, "AirPods Pro", 4000, "2026-01-12", 6),
    seed(89, amir, "Apple Watch SE", 3000, "2025-05-08", 6),
  ];
  deals[18].events[0].date = "2026-07-14";
  for (const i of [0, 6])
    deals[i].events.unshift({
      key: "note" + i,
      date: "2026-12-12",
      note: i
        ? "Уточнить поступление сегодня после 12:00."
        : "Попросил перезвонить 14 декабря после 11:00.",
    });
  return { items, deals };
}
