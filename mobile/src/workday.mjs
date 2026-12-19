import {
  catalog,
  day,
  dayAfterMonths,
  record,
  summary,
  validDate,
} from "./store.mjs";

export const tomorrow = shift(day, 1);
export const kinds = [
  "Перезвонить",
  "Обещал заплатить",
  "Не дозвонились",
  "Просит отсрочку",
  "Только заметка",
];
export function shift(iso, n) {
  return new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);
}
export const sum = (rows, read) =>
  rows.reduce((total, r) => total + read(r), 0);
export function onDay(r, iso) {
  const due = r.due.filter((x) => x.date === iso),
    income = r.movements.filter((x) => x.date === iso);
  const plan = sum(due, (x) => x.value),
    left = sum(due, (x) => x.rest);
  return {
    due,
    plan,
    left,
    paid: plan - left,
    income,
    received: sum(income, (x) => x.value),
  };
}
export function report(db, period = 1) {
  const start = [day, shift(day, -6), day.slice(0, 8) + "01"][period];
  const matches = (iso) => iso >= start && iso <= day;
  const due = [],
    movements = [],
    balances = [];
  for (const d of db.deals) {
    if (d.returned?.kind === "void") continue;
    const s = summary(d);
    if (!d.returned) for (const row of s.rows) due.push({ ...row, deal: d });
    if (s.rest)
      balances.push({
        deal: d,
        ...s,
        days: s.late
          ? (Date.parse(day) - Date.parse(s.next.date)) / 86400000
          : 0,
      });
    if (d.deposit)
      movements.push({
        deal: d,
        date: d.start,
        value: d.deposit,
        method: d.depositMethod || "Первый платёж",
      });
    for (const e of d.events)
      if (e.value)
        movements.push({
          deal: d,
          date: e.date,
          value: e.value,
          method: e.method || "Наличные",
        });
    if (d.returned?.paid)
      movements.push({
        deal: d,
        date: d.returned.date,
        value: -d.returned.paid,
        knownMethod: !!d.returned.method,
        method: d.returned.method || d.returned.title || "Возврат",
      });
  }
  balances.sort((a, b) => b.rest - a.rest);
  const overdue = balances
    .filter((x) => x.days)
    .sort((a, b) => b.days - a.days);
  const sales = db.deals
    .filter((d) => d.returned?.kind !== "void" && matches(d.start))
    .sort((a, b) => b.total - a.total);
  movements.sort((a, b) => b.date.localeCompare(a.date));
  const income = movements.filter((x) => matches(x.date));
  const adjustments = (db.operations || []).filter(
    (e) => e.title === "Изменение цены" && matches(e.date),
  );
  return {
    adjustments,
    adjustment: sum(adjustments, (e) => e.value),
    gross: sum(income, (m) => Math.max(0, m.value)),
    start,
    due,
    movements,
    income,
    balances,
    overdue,
    sales,
    today: onDay({ due, movements }, day),
    debt: sum(balances, (x) => x.rest),
    late: sum(overdue, (x) => x.late),
    sold: sum(sales, (d) => d.originalTotal ?? d.total),
    deposits: sum(sales, (d) => d.deposit),
    markup: sum(sales, (d) => d.extra),
    received: sum(income, (x) => x.value),
    refunds: sum(income, (x) => Math.max(0, -x.value)),
  };
}
// Preserve the original terms of an older call before replacing its task.
function withTask(deal, task) {
  const old = deal.task;
  if (!old) return { ...deal, task };
  const { kind, date, time, amount } = old;
  const events = deal.events.map((e) =>
    e.note && e.key === old.key && !e.followUp
      ? { ...e, followUp: { kind, date, time, amount } }
      : e,
  );
  return { ...deal, events, task };
}
export function conversation(db, id, input) {
  const d = db.deals.find((x) => x.id === id);
  if (!d || d.returned || !input.key || !kinds.includes(input.kind))
    throw Error("Проверьте договор и итог разговора.");
  const note = input.note?.trim() || "";
  if (input.kind === kinds[4]) {
    if (!note) throw Error("Введите заметку.");
    return record(db, id, { key: input.key, date: day, note });
  }
  const { kind, date, time } = input;
  if (!validDate(date) || date < day || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    throw Error("Проверьте дату и время напоминания.");
  const amount = kind === kinds[1] ? input.amount : 0;
  const rest = summary(d).rest;
  if (
    !rest ||
    (kind === kinds[1] &&
      (!Number.isSafeInteger(amount) || amount < 1 || amount > rest))
  )
    throw Error("Укажите целую сумму в пределах остатка.");
  const next = record(db, id, {
    key: input.key,
    date: day,
    note: [kind, note].filter(Boolean).join(" · "),
    followUp: { kind, date, time, amount },
  });
  if (next === db) return db;
  const task = { key: input.key, since: day, kind, date, time, amount, note };
  return {
    ...next,
    deals: next.deals.map((x) => (x.id === id ? withTask(x, task) : x)),
  };
}
export function finish(db, id) {
  return {
    ...db,
    deals: db.deals.map((d) =>
      d.id === id && d.task ? { ...d, task: { ...d.task, done: true } } : d,
    ),
  };
}
// Only new receipts after the conversation count. Corrections retain the original
// receipt's position, so correcting a past payment cannot satisfy a later promise.
export function taskFor(deal) {
  const t = deal.task;
  if (!t) return null;
  let left = t.amount;
  for (const e of deal.events) {
    if (e.key === t.key) break;
    let original = e;
    while (original.previous) original = original.previous;
    if (e.value && !original.transferred && e.date >= t.since)
      left = Math.max(0, left - e.value);
  }
  const done = !!(t.done || !summary(deal).rest || (t.amount && left === 0));
  return { ...t, deal, left, done };
}
export function tasks(db) {
  const all = db.deals
    .map(taskFor)
    .filter(Boolean)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const today = all.filter((t) => !t.done && t.date <= day),
    later = all.filter((t) => !t.done && t.date > day),
    done = all.filter((t) => t.done);
  return {
    today,
    later,
    done,
    count: new Set(today.map((t) => t.deal.clientId)).size,
  };
}

export function workdayDemo() {
  const items = catalog();
  const clients = [
    "Амир Алиев",
    "Адам Диев",
    "Ирина Белова",
    "Зарина Озова",
    "Тимур Ахриев",
    "Марьям Султанова",
    "Магомед Оздоев",
    "Амина Евлоева",
    "Рамзан Хасанов",
    "Лейла Цечоева",
    "Мурат Аушев",
    "Фатима Акиева",
  ].map((name, i) => ({
    id: i + 1,
    name,
    ...(i === 0 ? { hasPassport: true, demoPassport: "sample-one" } : {}),
    phone: "+7 000 000 00 " + String(i < 6 ? i + 1 : i + 5).padStart(2, "0"),
  }));
  // Customer, product, monthly amount, paid periods, contract date, markup.
  const deals = [
    [1, 2, 5000, 3, "2026-08-10"],
    [3, 3, 7000, 2, "2026-08-15"],
    [2, 1, 12000, 2, "2026-09-16"],
    [5, 5, 1500, 0, "2026-11-20"],
    [1, 4, 2000, 6, "2026-04-01"],
    [4, 4, 2400, 3, "2026-09-15"],
    [6, 2, 8500, 2, "2026-09-15"],
    [7, 5, 2000, 4, "2026-08-14"],
    [8, 3, 8100, 3, "2026-09-12"],
    [9, 2, 6000, 1, "2026-10-24"],
    [10, 4, 3000, 2, "2026-09-03"],
    [11, 3, 9000, 0, "2026-12-11", 9000],
    [12, 2, 7400, 0, "2026-12-09", 6600],
    [4, 5, 2100, 0, day, 900],
    [7, 2, 5700, 0, "2026-12-06", 1300],
  ].map(([clientId, item, amount, count, start, extra = 0], i) => {
    const x = items[item - 1],
      id = 124 - i;
    const events = Array.from({ length: count }, (_, j) => ({
      key: "receipt-" + id + "-" + j,
      date: dayAfterMonths(start, count - j),
      value: amount,
      method: "Наличные",
    }));
    return {
      id,
      clientId,
      client: clients[clientId - 1].name,
      start,
      events,
      name: x.name,
      title: x.name,
      photo: x.photo,
      icon: x.icon,
      desc: x.desc,
      spec: item === 1 ? "90 м²" : x.variants[0][0],
      total: 9 * amount,
      deposit: 3 * amount,
      price: 9 * amount - extra,
      extra,
      parts: Array(6).fill(amount),
    };
  });
  deals[5].events[0].method = "Карта";
  deals[6].events.unshift({
    key: "partial",
    date: "2026-12-15",
    method: "Перевод",
    value: 3000,
  });
  deals[8].events[0].method = "Перевод";
  deals[9].events[0].date = "2026-12-13";
  let db = { items, clients, deals };
  for (const [i, date, time, k, note, amount] of [
    [0, day, "10:30", 1, "Проверить поступление после звонка.", 5000],
    [1, day, "13:00", 2, "Повторить звонок в обед."],
    [6, day, "17:30", 0, "Уточнить, когда поступит остаток."],
    [10, shift(day, -1), "16:00", 0, "Удобнее говорить после работы."],
    [2, day, "11:00", 0, "Напомнить о платеже за монтаж."],
    [5, day, "09:00", 0, "Поступление подтверждено."],
  ]) {
    const d = deals[i],
      key = "task-" + i;
    d.task = {
      key,
      kind: kinds[k],
      date,
      time,
      amount: amount || 0,
      note,
      done: i === 5,
      since: date < day ? date : day,
    };
    d.events.unshift({ key, date: d.task.since, note });
  }
  return db;
}

export function dayTotals(db, iso) {
  const r = report(db, 0);
  const movements = r.movements.filter((m) => m.date === iso);
  const net = sum(movements, (m) => m.value);
  const byMethod = (method) =>
    sum(
      movements.filter((m) => m.method === method),
      (m) => m.value,
    );
  const refunds = sum(movements, (m) => Math.max(0, -m.value));
  return {
    movements,
    net,
    gross: net + refunds,
    refunds,
    debt: r.debt,
    cash: byMethod("Наличные"),
    card: byMethod("Карта"),
    transfer: byMethod("Перевод"),
    other: byMethod("Другое"),
    adjustment: sum(
      (db.operations || []).filter(
        (e) => e.date === iso && e.title === "Изменение цены",
      ),
      (e) => e.value,
    ),
    unknown: movements.some(
      (m) => m.method === "Первый платёж" || (m.value < 0 && !m.knownMethod),
    ),
  };
}

export function postpone(db, { id, key, from, date }) {
  const d = db.deals.find((d) => d.id === id);
  const t = d && taskFor(d);
  if (
    db.member ||
    db.actingAs ||
    !t ||
    t.done ||
    !t.amount ||
    t.key !== key ||
    from !== t.date ||
    !validDate(date) ||
    date <= from ||
    date < day
  )
    throw Error("Проверьте обещание и новый срок.");
  const task = { ...d.task, date };
  return {
    ...db,
    deals: db.deals.map((x) => (x === d ? withTask(d, task) : x)),
    operations: [
      {
        key: "postpone-" + key + "-" + date,
        id,
        date: day,
        loggedAt: Date.now(),
        actor: db.shop?.owner || "Владелец",
        title: "Перенос обещания",
        type: "Условия",
        reason: from + " → " + date + " · Без платежа",
      },
      ...(db.operations || []),
    ],
  };
}
