import { summary, money } from "./store.mjs";
import { shift, taskFor } from "./workday.mjs";

export const preferences = {
  days: [1, 2, 3, 4, 5, 6, 0],
  start: "21:00",
  end: "09:00",
  morning: true,
  at: "09:00",
  task: true,
  finance: false,
  stock: false,
  evening: false,
  close: "19:00",
  threshold: 2,
};
export function settings(input) {
  const ok =
    input &&
    Object.keys(input).length === Object.keys(preferences).length &&
    Object.entries(preferences).every(([k, v]) => {
      const x = input[k];
      if (k === "days")
        return (
          Array.isArray(x) &&
          x.length > 0 &&
          x.length <= 7 &&
          x.every((i) => Number.isInteger(i) && i >= 0 && i < 7)
        );
      if (k === "threshold") return Number.isInteger(x) && x >= 0 && x <= 9999;
      if (typeof v === "string")
        return typeof x === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
      return typeof x === "boolean";
    });
  if (!ok)
    throw Object.assign(Error("Проверьте настройки уведомлений."), {
      status: 422,
    });
  return input;
}
export function clock(timeZone = "Europe/Moscow", now = Date.now()) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
}
export function quiet({ start, end }, time) {
  return start > end
    ? time >= start || time < end
    : time >= start && time < end;
}
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export function canDeliver(row, p, day, time) {
  if (
    !row ||
    row.open === false ||
    row.date !== day ||
    (row.kind !== "draft" && !p[row.kind]) ||
    quiet(p, time) ||
    !p.days.includes(new Date(day).getUTCDay())
  )
    return false;
  const delay = minutes(time) - minutes(row.time);
  return delay >= 0 && delay < (row.kind === "task" ? 10 : 60);
}
const messages = {
  morning: ["summary", "Платежи на сегодня. Откройте рабочий список."],
  evening: ["summary", "Итоги дня готовы. Откройте отчёт."],
  draft: ["tasks", "Проверьте сохранённый черновик."],
  task: ["tasks", "Пора связаться с клиентом."],
  finance: ["operations", "Проверьте изменение платежа."],
  stock: ["catalog", "Проверьте остатки в каталоге."],
};
export function pushPayload(row, to, badge) {
  const [channelId, body] = messages[row.kind];
  return {
    to,
    title: "Rass Business",
    body,
    channelId,
    badge,
    ttl: 120,
    data: { notice: row.id },
    ...(row.kind === "task" ? { sound: "default" } : {}),
  };
}
function group(label, rows) {
  const clients = new Map();
  for (const { deal, rest, date } of rows) {
    const { clientId: id, client: name } = deal;
    if (!clients.has(id)) clients.set(id, { id, name, amount: 0, deals: [] });
    const c = clients.get(id);
    c.amount += rest;
    c.deals.push({ id: deal.id, date, amount: rest });
  }
  return { label, clients: [...clients.values()] };
}
// Always work from the authenticated shop projection. A cashier's queue has no private notes.
export function reminderDate(day, days) {
  for (let i = 1; i <= 7; i++) {
    const date = shift(day, i);
    if (days.includes(new Date(date).getUTCDay())) return date;
  }
}
export function buildNotices(db, day, time, p = preferences, reminders = []) {
  const staff = db.member,
    has = (k) => !staff || staff.rights.includes(k);
  const list = [],
    due = [],
    late = [],
    tomorrow = [],
    yesterday = shift(day, -1),
    next = shift(day, 1);
  let received = 0;
  if (has("payments"))
    for (const deal of (staff ? db.queue : db.deals) || []) {
      if (deal.returned) continue;
      const { id, client } = deal;
      const task = !staff && taskFor(deal);
      const overdue = [];
      for (const r of summary(deal).rows) {
        if (!r.rest) continue;
        const row = { ...r, deal };
        if (r.date === day) due.push(row);
        if (r.date === next) tomorrow.push(row);
        if (r.date === yesterday) late.push(row);
        if (r.date < day) overdue.push(row);
      }
      if (overdue.length && overdue[0].date < yesterday) {
        const date = overdue[0].date,
          age = (Date.parse(day) - Date.parse(date)) / 86400000;
        const stage = task && !task.done ? 1 : age >= 7 ? 7 : age >= 3 ? 3 : 1;
        list.push({
          key: ["late", id, date].join("/"),
          kind: "late",
          stage,
          ref: id,
          date: shift(date, 1),
          time: p.at,
          title:
            stage === 7
              ? "Проверить просрочку"
              : stage === 3
                ? "Связаться с клиентом"
                : "Просроченный платёж",
          detail: client + " · № " + id + " · дней просрочки " + age,
          amount: overdue.reduce((s, x) => s + x.rest, 0),
        });
      }
      if (staff) continue;
      if (task && !task.done) {
        const { date, time, key, kind, left } = task;
        list.push({
          key: JSON.stringify(["task", id, key, date, time]),
          kind: "task",
          ref: id,
          date,
          time,
          title: kind,
          detail: client + " · № " + id,
          amount: left || undefined,
        });
      }
      if (deal.start === day) received += deal.deposit;
      for (const e of deal.events) {
        if (e.value && e.date === day) received += e.value;
        if (e.previous && e.actorId && e.recorded === day)
          list.push({
            key: JSON.stringify(["finance", id, e.key]),
            kind: "finance",
            ref: id,
            date: day,
            time: e.loggedAt ? clock(db.shop?.timeZone, e.loggedAt) : time,
            title: e.value ? "Исправление платежа" : "Отмена платежа",
            detail: [
              client,
              "№ " + id,
              e.actor,
              money(e.previous.value) + " → " + money(e.value),
              e.reason,
            ]
              .filter(Boolean)
              .join(" · "),
          });
      }
    }
  if (due.length || late.length) {
    const groups = [];
    if (due.length) groups.push(group("Платежи сегодня", due));
    if (late.length) groups.push(group("Новые просрочки", late));
    const clients = new Set(due.map((r) => r.deal.clientId)).size;
    list.push({
      key: "morning/" + day,
      kind: "morning",
      date: day,
      time: p.at,
      title: "Сводка на сегодня",
      groups,
      detail: [
        due.length && "Платежей " + due.length + " · клиентов " + clients,
        late.length && "Новых просрочек " + late.length,
      ]
        .filter(Boolean)
        .join(" · "),
      amount: [...due, ...late].reduce((s, r) => s + r.rest, 0),
    });
  }
  if (!staff)
    for (const { key, date, time } of reminders) {
      const draft = db.drafts?.find((x) => x.key === key);
      if (draft)
        list.push({
          key: JSON.stringify(["draft", key, date, time]),
          kind: "draft",
          ref: key,
          date,
          time,
          title: "Проверить черновик",
          detail: draft.buyer,
          amount: draft.price,
        });
    }
  if (has("catalog"))
    for (const item of db.items || []) {
      if (item.service || item.archivedAt || item.visibility === "disabled")
        continue;
      item.market?.rows?.forEach((r, i) => {
        if (
          !Number.isFinite(r.stock) ||
          r.stock > p.threshold ||
          r.enabled === false
        )
          return;
        list.push({
          key: JSON.stringify(["stock", item.id, r.id ?? i]),
          kind: "stock",
          ref: item.id,
          variant: i,
          date: day,
          time,
          title: r.stock ? "Мало товара" : "Товар закончился",
          detail: [
            item.name,
            item.variants[i]?.[0],
            r.stock + " " + (item.unit || "шт."),
          ]
            .filter(Boolean)
            .join(" · "),
        });
      });
    }
  if (
    !staff &&
    p.evening &&
    time >= p.close &&
    (received || list.length || tomorrow.length)
  ) {
    list.push({
      key: "evening/" + day,
      kind: "evening",
      date: day,
      time: p.close,
      title: "Итоги дня",
      detail: "Поступления · завтра платежей " + tomorrow.length,
      amount: received,
    });
  }
  for (const row of list) {
    if (row.kind === "task" || row.kind === "draft")
      row.upcoming = row.date + row.time > day + time;
  }
  return list;
}
// Reading never resolves an event. A reopened obligation needs attention again.
export function syncNotices(
  previous,
  current,
  day,
  read = [],
  makeId = (k) => k,
) {
  const prior = new Map(previous.map((x) => [x.key, x])),
    seen = new Set(read);
  const result = current.map((row) => {
    const old = prior.get(row.key);
    prior.delete(row.key);
    const id = old?.open ? old.id : makeId(row.key);
    const renewed =
      (old?.upcoming && row.upcoming === false) ||
      row.stage > old?.stage ||
      (row.kind === "stock" && old?.title !== row.title);
    const keep = row.kind === "stock" && old?.open;
    return {
      ...row,
      ...(keep ? { date: old.date, time: old.time } : {}),
      id,
      open: true,
      ...(old?.open && old.opened ? { opened: true } : {}),
      read: !!(old?.open && old.read && !renewed) || seen.has(id),
    };
  });
  const cutoff = shift(day, -30);
  for (const old of prior.values()) {
    if (old.date < cutoff) continue;
    const { groups, ...item } = old;
    result.push({ ...item, read: true, open: false });
  }
  return result.sort((a, b) =>
    (b.date + b.time).localeCompare(a.date + a.time),
  );
}
