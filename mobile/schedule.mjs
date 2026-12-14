export function schedule(plan) {
  const [year, month, day] = plan.first.split("-").map(Number);
  const financed = plan.total - (plan.deposit ?? 0);
  const paid = financed - plan.remaining;
  return Array.from({ length: plan.months }, (_, i) => {
    const date = new Date(Date.UTC(year, month + i, 0));
    date.setUTCDate(Math.min(day, date.getUTCDate()));
    const end = Math.floor((financed * (i + 1)) / plan.months);
    return {
      index: i + 1,
      date: date.toISOString().slice(0, 10),
      value: end - Math.max(paid, Math.floor((financed * i) / plan.months)),
    };
  }).filter((x) => x.value > 0);
}
export function demoPlan(late = false) {
  const months = late ? 5 : 7;
  return {
    id: 1042,
    store: "Орбита",
    first: "2026-05-18",
    months: 10,
    total: 60000,
    remaining: 60000 - 6000 * months,
    late: late ? 12000 : 0,
    due: 6000,
    next: late ? "2026-10-18" : "2026-12-18",
    payments: Array.from({ length: months }, (_, i) => ({
      id: months - i,
      value: 6000,
      employee: "Анна Орлова",
      created: "2026-" + String(months + 4 - i).padStart(2, "0") + "-18",
    })),
  };
}
export function applyPayment(plan, value, paidOn = null) {
  if (!Number.isSafeInteger(value) || value < 1 || value > plan.remaining)
    throw Error("Проверьте сумму");
  const next = {
    ...plan,
    remaining: plan.remaining - value,
    payments: [
      {
        id: plan.payments.reduce((max, x) => Math.max(max, x.id || 0), 0) + 1,
        paidOn,
        value,
        created: "2026-12-13",
        employee: "Роман Алиев",
      },
      ...plan.payments,
    ],
  };
  return refreshDemo(next);
}
function refreshDemo(next) {
  const rows = schedule(next);
  return {
    ...next,
    promise: rows[0]?.date < "2026-12-13" ? next.promise : null,
    late: rows
      .filter((x) => x.date < "2026-12-13")
      .reduce((n, x) => n + x.value, 0),
    due: rows[0]?.value || 0,
    next: rows[0]?.date || null,
  };
}
export function createDemo(id, total, months, date, deposit = 0) {
  const first = date.split(".").reverse().join("-");
  if (
    !Number.isSafeInteger(total) ||
    !Number.isSafeInteger(months) ||
    !Number.isSafeInteger(deposit) ||
    deposit < 0 ||
    total - deposit < months ||
    total > 1e9 ||
    months < 1 ||
    months > 120 ||
    !/^20\d\d-\d\d-\d\d$/.test(first) ||
    !Number.isFinite(Date.parse(first)) ||
    !new Date(first).toISOString().startsWith(first)
  )
    throw Error("Проверьте сумму, срок от 1 до 120 месяцев и дату");
  const plan = {
    id,
    total,
    months,
    first,
    remaining: total - deposit,
    deposit,
    store: "Орбита",
    payments: deposit
      ? [
          {
            initial: true,
            value: deposit,
            employee: "Роман Алиев",
            created: "2026-12-13",
          },
        ]
      : [],
  };
  const rows = schedule(plan);
  return {
    ...plan,
    due: rows[0].value,
    next: first,
    late: rows
      .filter((x) => x.date < "2026-12-13")
      .reduce((n, x) => n + x.value, 0),
  };
}

export function changeDemo(p, op, args) {
  if (op === "promise") return { ...p, promise: args.date };
  if (op === "pay") return applyPayment(p, args.value, args.paidOn);
  if (op === "correct") {
    const x = p.payments.find(
      (item) => !item.initial && item.id === args.payment,
    );
    if (!x || args.value < 0 || args.value > p.remaining + x.value)
      throw Error("Проверьте сумму");
    return refreshDemo({
      ...p,
      remaining: p.remaining + x.value - args.value,
      payments: p.payments.map((item) =>
        item !== x
          ? item
          : {
              ...item,
              value: args.value,
              editor: "Роман Алиев",
              correction: { previous: x.value, reason: args.reason },
            },
      ),
    });
  }
  if (op === "terms") {
    const base = createDemo(
      p.id,
      args.total,
      args.months,
      args.first.split("-").reverse().join("."),
      args.deposit,
    );
    const entries = p.payments.filter((x) => !x.initial);
    const remaining = base.remaining - entries.reduce((s, x) => s + x.value, 0);
    if (remaining < 0) throw Error("Внесённая сумма больше остатка");
    return refreshDemo({
      ...base,
      promise: p.promise,
      remaining,
      payments: [...entries, ...base.payments],
    });
  }
  throw Error("Неизвестная операция");
}
