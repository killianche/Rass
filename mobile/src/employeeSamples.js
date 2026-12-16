// Simulator only. No privileged data or writes to a live store.
import { rightsList } from "./team.mjs";
import { report } from "./workday.mjs";
import { record, day } from "./store.mjs";
const seller = {
  rights: ["sales", "clients"],
  name: "Адам Диев",
  login: "adam.sever",
};
const cashier = {
  rights: ["payments"],
  name: "Мария Громова",
  login: "maria.sever",
};
const full = {
  rights: rightsList,
  name: "Лейла Цечоева",
  login: "leyla.sever",
};
const form = {
  screen: "StaffPayment",
  params: { id: 124, initialAmount: "2000" },
};
export const employeeSamples = {
  personal: seller,
  buyer: { ...seller, screen: "StaffSale", params: {} },
  products: { ...seller, screen: "StaffItems", params: { clientId: 1 } },
  estimate: { ...seller, tab: "calc" },
  cash: cashier,
  amount: { ...cashier, ...form },
  paid: { ...cashier, receipt: 2000 },
  combined: { ...full, after: true },
  figures: { ...full, tab: "reports", after: true },
  permissions: { ...full, tab: "access" },
  inventory: {
    rights: ["catalog"],
    name: "Зарина Осмоева",
    login: "zarina.sever",
  },
  people: { rights: ["clients"], name: "Мурат Аушев", login: "murat.sever" },
  retained: {
    ...full,
    ...form,
    rights: rightsList.filter((k) => k !== "catalog"),
    after: true,
    updated: true,
    params: { id: 124, initialAmount: "1000", updated: true },
  },
  changed: { ...seller, ...form, updated: true },
};
export function employeeSample(db, sample) {
  const { rights, name, login } = sample;
  const source =
    sample.after || sample.receipt
      ? record(db, 124, {
          key: "sample",
          method: "Наличные",
          date: day,
          value: 2000,
        })
      : db;
  const r = report(source, 0);
  return {
    ...source,
    member: { id: 1, name, login, rights },
    shop: { name: "Магазин «Север»" },
    queue: source.deals
      .filter((d) => r.balances.some((x) => x.deal.id === d.id))
      .map((d) => ({
        ...d,
        events: d.events
          .filter((e) => e.value > 0)
          .map((e) => ({
            date: e.date,
            method: e.method || "Наличные",
            value: e.value,
            ...(e.key === "sample" && rights.includes("correctOwn")
              ? { key: e.key, editableUntil: e.loggedAt + 86400000 }
              : {}),
          })),
      })),
    sales: source.deals.slice(0, 4),
    reports: {
      today: r.received,
      debt: r.debt,
      late: r.late,
      open: r.balances.length,
      overdue: r.overdue.length,
    },
  };
}
