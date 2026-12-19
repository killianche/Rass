import { moveStock } from "./market.mjs";
import { methods, divideTotal } from "./store.mjs";
import {
  day,
  dayAfterMonths,
  validDate,
  summary,
  receiptsByDate,
  record,
  key,
  money,
} from "./store.mjs";
import { shift, report } from "./workday.mjs";
const requireValue = (ok, message) => {
  if (!ok) throw Error(message);
};
export const changeTitles = {
  move: "Перенос срока",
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
    "Нет неоплаченных платежей.",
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
      "Выберите другую будущую дату между соседними платежами.",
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
        "Проверьте число или сумму платежей.",
      );
      const count = mode === "count" ? value : Math.ceil(before.rest / value);
      requireValue(count <= 36, "Допускается до 36 новых платежей.");
      const equal = divideTotal(before.rest, count);
      for (let i = 0; i < count; i++)
        put(
          dayAfterMonths(date, i),
          mode === "count"
            ? equal[i]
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
    "Даты должны идти по порядку. Проверьте соседние платежи.",
  );
  requireValue(
    mode === "move" || after.next.date > day,
    "Первый платёж по графику должен быть в будущем. Выберите другой срок.",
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
export function stopPayments(db, { id, action, reason, confirmed }) {
  const d = db.deals.find((d) => d.id === id);
  requireValue(
    !db.member && !db.actingAs && d && !d.returned && summary(d).late,
    "Только владелец может изменить отметку при просрочке.",
  );
  requireValue(
    ["mark", "remove", "keep"].includes(action) &&
      !!d.stop === (action !== "mark") &&
      (action !== "keep" || d.stop.check),
    "Обновите карточку.",
  );
  requireValue(
    confirmed === true && reason?.trim() && reason.length <= 500,
    "Укажите причину и подтвердите проверку.",
  );
  const next = { ...d };
  if (action === "remove") delete next.stop;
  else if (action === "mark") next.stop = { date: day, reason: reason.trim() };
  else next.stop = { ...d.stop, check: false };
  const title = {
    mark: "Платежи прекращены",
    remove: "Отметка снята",
    keep: "Отметка сохранена",
  }[action];
  return log({ ...db, deals: db.deals.map((x) => (x === d ? next : x)) }, [
    { id, title, type: "Изменения", reason: reason.trim() },
  ]);
}
export function syncStops(before, after) {
  if (after.deals === before.deals) return after;
  const entries = [];
  let changed = false;
  const deals = after.deals.map((d) => {
    if (!d.stop) return d;
    const old = before.deals.find((x) => x.id === d.id);
    if (!old || old === d) return d;
    const s = summary(d);
    if (!s.late) {
      const next = { ...d };
      delete next.stop;
      changed = true;
      entries.push({
        id: d.id,
        title: "Отметка снята автоматически",
        type: "Изменения",
        reason: d.returned
          ? "Возврат"
          : s.paid === summary(old).paid
            ? "Изменены условия без нового платежа"
            : "Нет текущей просрочки",
      });
      return next;
    }
    if (s.paid !== summary(old).paid) {
      changed = true;
      return { ...d, stop: { ...d.stop, check: true } };
    }
    return d;
  });
  if (!changed) return after;
  const next = { ...after, deals };
  return entries.length ? log(next, entries) : next;
}
// Save only elapsed obligations displaced by a change of terms. Cumulative
// thresholds let corrections re-evaluate the original dates from actual receipts.
function keepElapsed(d, before, next) {
  const saved = [...(d.elapsedDues ?? [])];
  let threshold = 0;
  for (const r of before.rows) {
    threshold += r.value;
    if (r.date >= day || !r.rest || saved.some((s) => s.date === r.date))
      continue;
    const index = next.dates.indexOf(r.date);
    if (index >= 0 && next.parts[index] === r.value) continue;
    saved.push({ date: r.date, threshold });
  }
  if (saved.length) next.elapsedDues = saved;
}
// Price adjustments close only a verified, positive balance. Receipts stay intact.
export function settle(db, { id, reason, value, confirmed }) {
  const d = onlyOpen(db, id),
    before = summary(d);
  agreement({ reason, confirmed });
  requireValue(
    !d.refundRequest && before.rest > 0 && before.paid > 0,
    "Закрытие недоступно. Проверьте оплату и возвраты.",
  );
  requireValue(
    value === before.paid && Number.isSafeInteger(value),
    value < before.paid
      ? "Цена ниже оплаты. Сначала сверьте переплату."
      : "Остаётся долг. Сверьте подтверждённую сумму.",
  );
  const paidRows = before.rows.filter((r) => r.value > r.rest);
  const delta = value - d.total;
  const change = {
    original: d.originalTotal ?? d.total,
    prior: d.total,
    total: value,
    delta,
    reason: reason.trim(),
    date: day,
    loggedAt: Date.now(),
    actor: db.shop?.owner || "Алина",
  };
  const next = {
    ...d,
    originalTotal: change.original,
    total: value,
    priceChange: change,
    parts: paidRows.map((r) => r.value - r.rest),
    dates: paidRows.map((r) => r.date),
  };
  keepElapsed(d, before, next);
  const after = summary(next);
  requireValue(!after.rest && !after.late, "Обновите данные договора.");
  return log({ ...db, deals: db.deals.map((x) => (x === d ? next : x)) }, [
    {
      id,
      title: "Изменение цены",
      type: "Условия",
      before,
      after,
      value: delta,
      prior: d.total,
      total: value,
      reason: change.reason,
    },
  ]);
}
export function cashCheck(db, { date, value }) {
  requireValue(
    validDate(date) && date <= day && Number.isSafeInteger(value) && value >= 0,
    "Укажите дату и фактическую сумму наличных.",
  );
  const expected = report(db)
    .movements.filter((m) => m.date === date && m.method === "Наличные")
    .reduce((v, m) => v + m.value, 0);
  return log(db, [
    {
      type: "Платежи",
      title: "Сверка кассы",
      actual: date,
      expected,
      value,
      difference: value - expected,
      reason:
        "По журналу " +
        money(expected) +
        " · Фактически " +
        money(value) +
        " · Разница " +
        money(value - expected),
    },
  ]);
}
export function revise(db, id, a) {
  const d = onlyOpen(db, id);
  agreement(a);
  const { next, before, after } = propose(d, a);
  keepElapsed(d, before, next);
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
function validatePayout(s, a, paid) {
  requireValue(
    !a.method || methods.includes(a.method),
    "Проверьте способ возврата.",
  );
  if (a.kind === "end" && a.retained !== undefined)
    requireValue(
      a.retained === s.paid - paid,
      "Согласованная стоимость не совпадает с оплатой. Сначала завершите расчёты.",
    );
}
export function requestRefund(db, id, a, cancel) {
  const d = onlyOpen(db, id),
    s = summary(d);
  requireValue(
    cancel ? !!d.refundRequest : !d.refundRequest,
    "Проверьте состояние возврата.",
  );
  if (!cancel) {
    requireValue(
      ["return", "end"].includes(a.kind) &&
        a.reason?.trim() &&
        Number.isSafeInteger(a.value) &&
        a.value > 0 &&
        a.value <= s.paid &&
        (a.kind !== "return" || a.value === s.paid),
      "Проверьте сумму и причину возврата.",
    );
    validatePayout(s, a, a.value);
  }
  const request = cancel ? d.refundRequest : a;
  return log(
    {
      ...db,
      deals: db.deals.map((x) =>
        x === d
          ? { ...d, refundRequest: cancel ? null : { ...a, date: day } }
          : x,
      ),
    },
    [
      {
        id,
        title: cancel ? "Запрос возврата отменён" : "Ожидается выдача",
        type: "Исправления",
        reason: request.reason,
        value: request.value,
      },
    ],
  );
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
  validatePayout(s, a, paid);
  const req = d.refundRequest;
  requireValue(
    !req ||
      (req.kind === a.kind &&
        req.value === paid &&
        req.method === a.method &&
        req.retained === a.retained),
    "Сумма или условия изменились. Отмените исходный запрос.",
  );
  const returned = {
    method: a.method,
    retained: a.retained,
    date: day,
    reason: a.reason.trim(),
    kind: a.kind,
    paid,
    received: s.paid,
    title: closing[a.kind],
  };
  return log(
    {
      ...db,
      ...(a.kind === "end" ? {} : moveStock(db, d, day, true)),
      deals: db.deals.map((x) =>
        x === d ? { ...d, refundRequest: null, returned } : x,
      ),
    },
    [
      {
        id,
        type: "Исправления",
        title: returned.title,
        method: returned.method,
        value: paid,
        reason: returned.reason,
      },
    ],
  );
}
function newestFirst(a, b) {
  return (
    (b.date ?? "").localeCompare(a.date ?? "") ||
    (b.loggedAt || 0) - (a.loggedAt || 0)
  );
}

function eventHistory(e, d) {
  if (e.note)
    return [
      {
        ...e,
        title: "Разговор",
        followUp: e.followUp ?? (d.task?.key === e.key ? d.task : null),
      },
    ];
  const rows = [];
  for (let r = e; r; r = r.previous) {
    let title = r === e ? "Платёж" : "Исходный платёж";
    if (r.previous) title = r.value ? "Исправлен платёж" : "Запись отменена";
    if (r.related)
      title =
        (r.transferred ? "Зачёт из договора № " : "Перенос в договор № ") +
        r.related;
    rows.push({
      key: r.key,
      receiptKey: e.key,
      superseded: r !== e,
      title,
      date: r.recorded ?? r.date,
      loggedAt: r.loggedAt,
      actual: r.date,
      actor: r.actor,
      method: r.method || "Наличные",
      value: r.value || r.previous?.value,
      voided: !r.value,
      reason: [r.reason, r.memo].filter(Boolean).join(" · "),
    });
  }
  return rows;
}

// Match summary's FIFO allocation. For a settled row, only the portion
// still outstanding on the due date was late.
function delayHistory(deal, schedule) {
  let threshold = 0;
  let receipts;
  return schedule.flatMap((row, index) => {
    threshold += row.value;
    if (row.date >= day || !row.value || (deal.returned && row.rest)) return [];
    const settled = !row.rest;
    const end = settled ? row.completed : day;
    if (!end || end <= row.date) return [];
    let value = row.rest;
    let closingKey;
    if (settled) {
      // Several receipts can share one day. Only the one that crosses
      // this instalment's threshold gets the final delay.
      receipts ??= receiptsByDate(deal);
      let paid = 0,
        onTime = 0;
      for (const receipt of receipts) {
        paid += receipt.value;
        if (receipt.date <= row.date) onTime = paid;
        if (paid >= threshold) {
          closingKey = receipt.key;
          break;
        }
      }
      value = Math.min(row.value, Math.max(0, threshold - onTime));
    }
    if (!value) return [];
    return [
      {
        key: "delay-" + index,
        date: row.date,
        delayDays: (Date.parse(end) - Date.parse(row.date)) / 86400000,
        settled,
        completed: row.completed,
        closingKey,
        title: settled
          ? "Срок платежа"
          : value < row.value
            ? "Недоплата"
            : "Не оплачено",
        value,
      },
    ];
  });
}

export function dealHistory(db, deal, schedule = summary(deal).rows) {
  const delays = delayHistory(deal, schedule);
  const payments = deal.events.flatMap((e) => eventHistory(e, deal));
  const byKey = new Map(
    payments.filter((x) => x.receiptKey).map((x) => [x.key, x]),
  );
  for (const delay of delays) {
    const closing = delay.closingKey && byKey.get(delay.closingKey);
    if (closing) (closing.delays ??= []).push(delay);
  }
  // Transfers have both an operation and a receipt. Keep the receipt so
  // its revisions and attachments remain accessible without a duplicate.
  return [
    ...(db.operations ?? []).filter((x) => x.id === deal.id && !x.related),
    ...payments,
    ...delays,
    ...contractEntries(deal),
  ].sort(newestFirst);
}

function contractEntries(d) {
  const entries = [];
  if (d.returned && !d.returned.kind)
    entries.push({
      id: d.id,
      ...d.returned,
      title: "Полный возврат",
      type: "Исправления",
      value: d.returned.paid,
    });
  if (d.deposit)
    entries.push({
      id: d.id,
      date: d.start,
      loggedAt: d.loggedAt,
      type: "Платежи",
      title: "Первый платёж",
      method: d.depositMethod,
      value: d.deposit,
      actor: d.actor,
    });
  entries.push({
    id: d.id,
    date: d.start,
    loggedAt: d.loggedAt,
    type: "Продажи",
    title: "Продажа в рассрочку",
    value: d.originalTotal ?? d.total,
    actor: d.actor,
  });

  return entries;
}

export function journal(db, id) {
  const entries = [...(db.operations || [])];
  for (const d of db.deals) {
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
    entries.push(...contractEntries(d));
  }
  return entries.filter((e) => id == null || e.id === id).sort(newestFirst);
}
