import {
  day,
  dayAfterMonths,
  validDate,
  summary,
  record,
  key,
  money,
} from "./store.mjs";
import { shift } from "./workday.mjs";
const requireValue = (ok, message) => {
  if (!ok) throw Error(message);
};
export const changeTitles = {
  move: "Перенос взноса",
  delay: "Отсрочка",
  count: "Новый график",
  amount: "Новый график",
};
export const closing = {
  return: "Полный возврат",
  end: "Расторжение",
  void: "Ошибка оформления",
};
const onlyOpen = (db, id) => {
  const d = db.deals.find((x) => x.id === id);
  requireValue(d && !d.returned, "Договор недоступен.");
  return d;
};
function agreement(a) {
  requireValue(
    a.reason?.trim() && a.confirmed,
    "Укажите основание и подтвердите изменения.",
  );
}
export function limits(rows, index) {
  const row = rows[index];
  const prior = row?.value > row?.rest ? row.date : rows[index - 1]?.date;
  return {
    min: shift(prior > day ? prior : day, 1),
    max: rows[index + 1] ? shift(rows[index + 1].date, -1) : undefined,
  };
}
export function propose(d, { mode, index, date, value }) {
  const before = summary(d),
    rows = before.rows,
    plan = [];
  requireValue(
    before.rest > 0 && Object.hasOwn(changeTitles, mode),
    "Нет неоплаченных взносов.",
  );
  const put = (date, value) => plan.push({ date, value });
  if (mode === "move") {
    const { min, max } = limits(rows, index);
    requireValue(
      rows[index]?.rest &&
        validDate(date) &&
        date >= min &&
        (!max || date <= max) &&
        date !== rows[index].date,
      "Выберите другую будущую дату между соседними взносами.",
    );
    rows.forEach((r, i) => {
      if (index !== i) return put(r.date, r.value);
      if (r.value > r.rest) put(r.date, r.value - r.rest);
      put(date, r.rest);
    });
  } else {
    for (const r of rows) if (r.value > r.rest) put(r.date, r.value - r.rest);
    if (mode === "delay") {
      requireValue([1, 2, 3].includes(value), "Выберите срок отсрочки.");
      for (const r of rows)
        if (r.rest) put(dayAfterMonths(r.date, value), r.rest);
    } else {
      requireValue(validDate(date) && date > day, "Выберите будущую дату.");
      requireValue(
        Number.isSafeInteger(value) && value > 0 && value <= before.rest,
        "Проверьте число или сумму взносов.",
      );
      const count = mode === "count" ? value : Math.ceil(before.rest / value);
      requireValue(count <= 36, "Допускается до 36 новых взносов.");
      for (let i = 0; i < count; i++)
        put(
          dayAfterMonths(date, i),
          mode === "count"
            ? Math.floor(before.rest / count) +
                (i < before.rest % count ? 1 : 0)
            : Math.min(value, before.rest - i * value),
        );
    }
  }
  const next = {
    ...d,
    parts: plan.map((r) => r.value),
    dates: plan.map((r) => r.date),
  };
  const after = summary(next);
  requireValue(
    plan.every(
      (r, i) => validDate(r.date) && (!i || plan[i - 1].date < r.date),
    ),
    "Даты должны идти по порядку. Проверьте соседние взносы.",
  );
  requireValue(
    mode === "move" || after.next.date > day,
    "Первый взнос должен быть в будущем. Выберите другой срок.",
  );
  requireValue(
    plan.reduce((s, r) => s + r.value, d.deposit) === d.total,
    "Сумма договора изменилась.",
  );
  return { next, before, after };
}
function log(db, entries) {
  const user = db.shop?.owner || "Алина";
  return {
    ...db,
    operations: [
      ...entries.map((e) => ({
        ...e,
        actor: user,
        loggedAt: Date.now(),
        key: key(),
        date: day,
      })),
      ...(db.operations ?? []),
    ],
  };
}
export function revise(db, id, a) {
  const d = onlyOpen(db, id);
  agreement(a);
  const { next, before, after } = propose(d, a);
  return log({ ...db, deals: db.deals.map((x) => (x === d ? next : x)) }, [
    {
      id,
      title: changeTitles[a.mode],
      type: "Условия",
      before,
      after,
      reason: a.reason,
    },
  ]);
}
export function eligible(d, e, x) {
  return !!(
    e?.value &&
    !d.returned &&
    x &&
    d.id !== x.id &&
    !x.returned &&
    x.start <= e.date &&
    summary(x).rest >= e.value
  );
}
export function moveReceipt(db, id, a) {
  agreement(a);
  const d = onlyOpen(db, id),
    x = onlyOpen(db, a.target),
    e = d.events.find((r) => r.key === a.key);
  requireValue(
    eligible(d, e, x),
    "Проверьте дату, платёж и остаток второго договора.",
  );
  const reason = a.reason.trim();
  const source = record(db, id, {
    key: key(),
    date: e.date,
    value: 0,
    method: e.method,
    photo: e.photo,
    reason,
    replaces: e.key,
    related: x.id,
  });
  const next = record(source, x.id, {
    key: key(),
    date: e.date,
    value: e.value,
    method: e.method,
    reason,
    related: id,
    transferred: true,
  });
  const fields = {
    reason,
    type: "Исправления",
    value: e.value,
    actual: e.date,
  };
  return log(next, [
    { ...fields, id, related: x.id, title: "Перенос в договор № " + x.id },
    { ...fields, id: x.id, related: id, title: "Зачёт из договора № " + id },
  ]);
}
export function closeDeal(db, id, a) {
  const d = onlyOpen(db, id),
    s = summary(d);
  agreement(a);
  requireValue(Object.hasOwn(closing, a.kind), "Выберите тип завершения.");
  const paid = a.kind === "void" ? 0 : a.kind === "return" ? s.paid : a.value;
  requireValue(
    Number.isSafeInteger(paid) && paid >= 0 && paid <= s.paid,
    "Укажите сумму в пределах полученного.",
  );
  const returned = {
    date: day,
    reason: a.reason.trim(),
    kind: a.kind,
    paid,
    received: s.paid,
    title: closing[a.kind],
  };
  return log(
    { ...db, deals: db.deals.map((x) => (x === d ? { ...d, returned } : x)) },
    [
      {
        id,
        type: "Исправления",
        title: returned.title,
        value: paid,
        reason: returned.reason,
      },
    ],
  );
}
export function journal(db, id) {
  const entries = [...(db.operations || [])];
  for (const d of db.deals) {
    if (d.returned && !d.returned.kind)
      entries.push({
        id: d.id,
        ...d.returned,
        title: "Полный возврат",
        type: "Исправления",
        value: d.returned.paid,
      });
    for (const e of d.events) {
      for (let r = e; r; r = r.previous) {
        if (r.related || r.note) continue;
        const title = r.previous
          ? r.value
            ? "Исправлен платёж"
            : "Запись отменена"
          : "Платёж";
        entries.push({
          id: d.id,
          loggedAt: r.loggedAt,
          date: r.recorded ?? r.date,
          actual: r.date,
          type: r.previous ? "Исправления" : "Платежи",
          title,
          value: r.value,
          reason: r.previous
            ? "Было " + money(r.previous.value) + " · " + r.reason
            : r.memo,
          actor: r.actor,
          method: r.method,
        });
      }
    }
    if (d.deposit)
      entries.push({
        id: d.id,
        date: d.start,
        loggedAt: d.loggedAt,
        type: "Платежи",
        title: "Первый взнос",
        value: d.deposit,
        actor: d.actor,
      });
    entries.push({
      id: d.id,
      date: d.start,
      loggedAt: d.loggedAt,
      type: "Продажи",
      title: "Продажа в рассрочку",
      value: d.total,
      actor: d.actor,
    });
  }
  return entries
    .filter((e) => id == null || e.id === id)
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || (b.loggedAt || 0) - (a.loggedAt || 0),
    );
}
