import { day, summary } from "./store.mjs";

// This projection has no customer data, store identifiers, notes or private flags.
export function premium(deals) {
  const rows = [],
    receipts = [];
  let good = 0,
    bad = 0,
    overdue = 0,
    missed = 0,
    first = null,
    late = 0,
    total = 0,
    rest = 0;
  for (const d of deals) {
    if (d.returned) continue;
    const s = summary(d);
    total += d.total;
    rest += s.rest;
    late += s.late;
    rows.push({ start: d.start, total: d.total, rest: s.rest });
    if (d.deposit)
      receipts.push({ date: d.start, value: d.deposit, initial: true });
    for (const e of d.events)
      if (e.value > 0) receipts.push({ date: e.date, value: e.value });
    const elapsed = d.elapsedDues ?? [];
    for (const old of elapsed) {
      const onTime = d.events.reduce(
        (sum, e) => sum + (e.value > 0 && e.date <= old.date ? e.value : 0),
        0,
      );
      if (onTime >= old.threshold) good++;
      else missed++;
    }
    for (const r of s.rows) {
      // A partially paid row can remain at its old date after moving its balance.
      if (elapsed.some((old) => old.date === r.date)) continue;
      if (!r.rest && r.value > 0) {
        if (r.completed && r.completed <= r.date) good++;
        else bad++;
      } else if (r.rest && r.date < day) {
        overdue++;
        if (!first || r.date < first) first = r.date;
      }
    }
  }
  rows.sort((a, b) => b.start.localeCompare(a.start));
  receipts.sort((a, b) => b.date.localeCompare(a.date));
  const count = good + bad + overdue + missed;
  return {
    rows,
    receipts,
    first,
    last: receipts[0],
    active: rows.filter((x) => x.rest > 0).length,
    total,
    paid: total - rest,
    late,
    rest,
    good,
    bad,
    overdue,
    missed,
    count,
    score: count ? Math.round((100 * good) / count) : null,
  };
}
export function behavior(d, p = premium([d])) {
  if (!p.rest) return "Погашено";
  if (!p.late) return "По графику";
  if (d.stop) return d.stop.check ? "Платёж получен" : "Платежи прекращены";
  return p.last?.date > p.first ? "Частичная оплата" : "Просрочка";
}
export function networkExample() {
  // Isolated scenario. Never inserted into the working shop or its reports.
  function closed(start, total, n, onTime, month) {
    const dates = Array.from(
      { length: n },
      (_, i) =>
        "2026-" +
        String(month + Math.floor(i / 2)).padStart(2, "0") +
        "-" +
        (i % 2 ? "15" : "05"),
    );
    return {
      start,
      total,
      deposit: 0,
      parts: dates.map(() => total / n),
      dates,
      events: dates.map((date, i) => ({
        date: i < onTime ? date : date.slice(0, -2) + (i % 2 ? "16" : "06"),
        value: total / n,
      })),
    };
  }
  return [
    {
      start: "2026-06-12",
      total: 45000,
      deposit: 15000,
      parts: Array(6).fill(5000),
      events: ["2026-07-12", "2026-08-12"].map((date) => ({
        date,
        value: 5000,
      })),
    },
    {
      start: "2026-05-05",
      total: 30000,
      deposit: 14000,
      parts: [2000, 2000, 2000, 2000, 4000, 4000],
      dates: [
        "2026-07-01",
        "2026-08-01",
        "2026-09-01",
        "2026-10-01",
        "2026-12-19",
        "2027-01-19",
      ],
      events: ["2026-07-01", "2026-08-01", "2026-09-01", "2026-10-01"].map(
        (date) => ({ date, value: 2000 }),
      ),
    },
    closed("2026-04-01", 18000, 9, 5, 4),
    closed("2026-02-01", 20000, 8, 4, 2),
  ];
}

// Only the offline training workspace supplies these stores. Project aggregates,
// never another shop's contracts, notes or identifiers, to the active screen.
export function demoNetwork(stores, tag) {
  if (!tag) return premium([]);
  const training = [];
  if (tag === "sample-two") {
    const dates = Array.from(
      { length: 12 },
      (_, i) => "2026-" + String(i + 1).padStart(2, "0") + "-18",
    );
    dates[10] = "2026-12-21";
    dates[11] = "2027-01-21";
    training.push({
      start: "2026-01-01",
      total: 72000,
      deposit: 0,
      parts: dates.map(() => 6000),
      dates,
      events: dates.slice(0, 10).map((date, i) => ({
        date: i === 9 ? "2026-10-19" : date,
        value: 6000,
      })),
    });
  }
  return premium(
    training.concat(
      stores.flatMap((shop) => {
        const match = shop.clients.find(
          (c) => c.demoPassport === tag && !c.archivedAt,
        );
        if (!match) return [];
        const own = shop.deals.filter((d) => d.clientId === match.id);
        if (
          tag === "sample-one" &&
          match.id === 1 &&
          own.some((d) => d.id === 124)
        ) {
          // The supplied exercise has its own starting schedule. Keep new sales and receipts visible.
          const example = networkExample();
          const sale = own.find((d) => d.id === 124);
          example[0].events.push(
            ...sale.events.filter(
              (e) => !String(e.key).startsWith("receipt-124-"),
            ),
          );
          return example.concat(own.filter((d) => d.id > 124));
        }
        return own;
      }),
    ),
  );
}
