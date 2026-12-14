import { promises } from "./store.mjs";
import { schedule } from "./schedule.mjs";

// Only summaries of this shop's agreements leave the server. The date of a
// receipt and the instalment it covers can belong to different business days.
export function daybook(plans, today) {
  let planned = 0,
    received = 0;
  const accounts = plans.map((p) => {
    const financed = p.total - (p.deposit || 0);
    const rows = schedule({ ...p, remaining: financed });
    planned += rows.find((x) => x.date === today)?.value || 0;
    let paid = financed - p.remaining,
      next = null,
      due = 0,
      late = 0;
    for (const row of rows) {
      const used = Math.min(row.value, paid);
      paid -= used;
      if (used === row.value) continue;
      if (!next) {
        next = row.date;
        due = row.value - used;
      }
      if (row.date < today) late += row.value - used;
    }
    if (p.receivedToday != null) {
      received += p.receivedToday;
      if (p.created.slice(0, 10) === today) received += p.deposit || 0;
    } else {
      // Demo receipts already include the deposit.
      for (const entry of p.payments || [])
        if ((entry.paidOn || entry.created)?.slice(0, 10) === today)
          received += entry.value;
    }
    return {
      id: p.id,
      remaining: p.remaining,
      next,
      due,
      late,
      months: p.months,
      product: p.product,
    };
  });
  return { planned, received, accounts };
}

export function shopDay(rows) {
  const day = { planned: 0, covered: 0, left: 0, received: 0 };
  for (const r of rows) {
    if (![r.planned, r.today, r.received].every(Number.isSafeInteger))
      return null;
    day.planned += r.planned;
    day.left += r.today;
    day.received += r.received;
  }
  day.covered = day.planned - day.left;
  return day;
}
const normalize = (text) => text.toLowerCase().replace(/ё/g, "е").trim();
export function agreements(rows, query, filter) {
  const words = normalize(query).replace(/№/g, "").split(/\s+/);
  return rows
    .flatMap((person) =>
      (person.accounts || [])
        .filter((plan) => {
          if (filter === "open" && !plan.remaining) return false;
          if (filter === "closed" && plan.remaining) return false;
          if (filter === "late" && !plan.late) return false;
          const label = normalize(
            [person.name, person.phone, plan.id, plan.product].join(" "),
          );
          return words.every((w) => label.includes(w));
        })
        .map((plan) => ({ person, plan })),
    )
    .sort(
      (a, b) =>
        (a.plan.next || "z").localeCompare(b.plan.next || "z") ||
        a.plan.id - b.plan.id,
    );
}

export function groupedPromises(rows, through) {
  const byClient = new Map();
  for (const item of promises(rows)) {
    if (through && item.promise > through) continue;
    const previous = byClient.get(item.person.id);
    if (!previous) byClient.set(item.person.id, item);
    else {
      previous.parts.push(...item.parts);
      previous.value += item.value;
      if (item.days > previous.days) {
        previous.days = item.days;
        previous.date = item.date;
      }
    }
  }
  return [...byClient.values()];
}

export function quote(price, deposit, term) {
  const values = [price, deposit || "0", term].map((x) => x.replace(/\s/g, ""));
  if (!values.every((x) => /^\d+$/.test(x))) return null;
  const [total, paid, months] = values.map(Number);
  const remaining = total - paid;
  if (total > 1e9 || months < 1 || months > 120 || remaining < months)
    return null;
  return {
    remaining,
    months,
    low: Math.floor(remaining / months),
    high: Math.ceil(remaining / months),
  };
}
