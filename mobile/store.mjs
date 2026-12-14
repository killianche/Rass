import { schedule } from "./schedule.mjs";
// Let thousands wrap if necessary, but keep the currency with the final group.
export const money = (n) =>
  n.toLocaleString("ru-RU").replace(/[\u00a0\u202f]/g, " ") + "\u00a0₽";
export const date = (iso) =>
  new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
const fold = (s) => s.trim().toLowerCase().replace(/ё/g, "е");
export const digits = (s) => s.replace(/\D/g, "").replace(/^8(?=\d{10}$)/, "7");
export function visible(rows, query, filter) {
  const text = fold(query),
    parts = text.split(/\s+/);
  const phone = /^[\d+()\s–-]+$/.test(text) ? digits(text) : "";
  return rows
    .filter(
      (r) =>
        (filter === "all" || r[filter] > 0) &&
        (phone
          ? digits(r.phone).includes(phone)
          : parts.every((p) => fold(r.name).includes(p))),
    )
    .sort(
      (a, b) =>
        (a.next || "z").localeCompare(b.next || "z") ||
        a.name.localeCompare(b.name, "ru"),
    );
}
export function totals(rows) {
  return rows.reduce(
    (s, r) => ({
      remaining: s.remaining + r.remaining,
      today: s.today + r.today,
      late: s.late + r.late,
    }),
    { remaining: 0, today: 0, late: 0 },
  );
}
export function preview(draft) {
  const raw = (draft.total || "").replace(/\s/g, "");
  const total = Number(raw),
    months = Number(draft.months);
  const first = (draft.first || "").trim().split(".").reverse().join("-");
  if (!/^\d+$/.test(raw) || total < 1 || total > 1e9)
    return { error: "Введите целую сумму от 1 до 1 000 000 000 ₽." };
  if (
    !/^\d+$/.test(draft.months) ||
    months < 1 ||
    months > 120 ||
    months > total
  )
    return {
      error:
        "Срок от 1 до 120 месяцев. Каждый взнос должен быть не меньше рубля.",
    };
  if (
    !/^20\d\d-\d\d-\d\d$/.test(first) ||
    !Number.isFinite(Date.parse(first)) ||
    !new Date(first).toISOString().startsWith(first)
  )
    return { error: "Введите существующую дату в формате ДД.ММ.ГГГГ." };
  const args = { total, months, first };
  return { args, rows: schedule({ ...args, remaining: total }) };
}
export function statement(plans, today) {
  let next = null,
    due = 0,
    now = 0,
    late = 0,
    remaining = 0;
  const events = [];
  const start = Date.parse(today);
  for (const p of plans) {
    if (!p.remaining) continue;
    let missed;
    remaining += p.remaining;
    for (const row of schedule(p)) {
      const days = (Date.parse(row.date) - start) / 86400000;
      if (days < 0) {
        late += row.value;
        if (!missed) {
          missed = { plan: p.id, date: row.date, days, value: 0 };
          events.push(missed);
        }
        missed.value += row.value;
      } else if (days < 30) {
        events.push({ plan: p.id, date: row.date, days, value: row.value });
      }
      if (row.date === today) now += row.value;
      if (!next || row.date < next) {
        next = row.date;
        due = 0;
      }
      if (row.date === next) due += row.value;
    }
  }
  return {
    next,
    due,
    today: now,
    late,
    remaining,
    count: plans.length,
    events,
  };
}

// Keep the plan ids so a grouped sum can never be submitted as one payment.
export function agenda(rows, period) {
  const items = [];
  let total = 0;
  for (const person of rows) {
    const dates = new Map();
    for (const part of person.events) {
      if (part.days < 0 || part.days >= period) continue;
      const { date, days } = part;
      if (!dates.has(date))
        dates.set(date, { person, date, days, value: 0, parts: [] });
      const item = dates.get(date);
      item.parts.push(part);
      item.value += part.value;
      total += part.value;
    }
    items.push(...dates.values());
  }
  items.sort(
    (a, b) =>
      a.days - b.days || a.person.name.localeCompare(b.person.name, "ru"),
  );
  return { items, total };
}

export function arrears(rows, byValue = false) {
  return rows
    .filter((r) => r.late > 0)
    .map((person) => {
      const parts = person.events
        .filter((e) => e.days < 0)
        .sort((a, b) => a.days - b.days);
      return {
        person,
        value: person.late,
        date: parts[0].date,
        days: -parts[0].days,
        parts,
      };
    })
    .sort(
      (a, b) =>
        (byValue && b.value - a.value) || b.days - a.days || b.value - a.value,
    );
}

export function displayPhone(phone) {
  return phone.replace(/^7(\d{3})(\d{3})(\d{2})(\d{2})$/, "+7 $1 $2-$3-$4");
}
