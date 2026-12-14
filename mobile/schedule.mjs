export function schedule(plan) {
  const [year, month, day] = plan.first.split("-").map(Number);
  const paid = plan.total - plan.remaining;
  return Array.from({ length: plan.months }, (_, i) => {
    const date = new Date(Date.UTC(year, month + i, 0));
    date.setUTCDate(Math.min(day, date.getUTCDate()));
    const end = Math.floor((plan.total * (i + 1)) / plan.months);
    return {
      index: i + 1,
      date: date.toISOString().slice(0, 10),
      value: end - Math.max(paid, Math.floor((plan.total * i) / plan.months)),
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
      value: 6000,
      employee: "Анна Орлова",
      created: "2026-" + String(months + 4 - i).padStart(2, "0") + "-18",
    })),
  };
}
export function applyPayment(plan, value) {
  if (!Number.isSafeInteger(value) || value < 1 || value > plan.remaining)
    throw Error("Проверьте сумму");
  const next = {
    ...plan,
    remaining: plan.remaining - value,
    payments: [
      { value, created: "2026-12-13", employee: "Роман Алиев" },
      ...plan.payments,
    ],
  };
  const rows = schedule(next);
  return {
    ...next,
    late: rows
      .filter((x) => x.date < "2026-12-13")
      .reduce((n, x) => n + x.value, 0),
    due: rows[0]?.value || 0,
    next: rows[0]?.date || null,
  };
}
export function createDemo(id, total, months, date) {
  const first = date.split(".").reverse().join("-");
  if (
    !Number.isSafeInteger(total) ||
    !Number.isSafeInteger(months) ||
    total < months ||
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
    remaining: total,
    store: "Орбита",
    payments: [],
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
