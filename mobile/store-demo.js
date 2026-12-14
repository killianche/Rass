import React, { useState } from "react";
import { Store } from "./store-screen";
import { demoPlan, applyPayment, createDemo } from "./schedule.mjs";
import { statement } from "./store.mjs";
const shop = { name: "Орбита", role: "edit", verified: true, id: 1 };
const today = "2026-12-13";
function seed() {
  return [
    ["Адам Аушев", demoPlan()],
    ["Лейла Саидова", createDemo(1043, 12000, 4, "13.12.2026")],
    ["Ильяс Умаров", demoPlan(true)],
    ["Амина Озова", createDemo(1045, 12500, 5, "13.12.2026")],
    ["Аслан Беков", createDemo(1046, 9000, 3, "14.12.2026")],
    ["Саид Алиев", createDemo(1047, 36000, 4, "25.12.2026")],
    ["Зара Макиева", createDemo(1048, 14400, 4, "14.12.2026")],
    ["Муса Оздоев", createDemo(1049, 18000, 4, "10.12.2026")],
    ["Алина Алиева", createDemo(1050, 14000, 4, "01.12.2026")],
  ].map(([name, plan], i) => ({
    name,
    id: i + 1,
    phone: "7900000000" + i,
    passport: "000000000" + i,
    plans: [
      { ...plan, id: 1042 + i },
      ...(i === 1 ? [createDemo(1051, 6000, 3, "13.12.2026")] : []),
      ...(i === 8 ? [createDemo(1052, 9000, 2, "07.12.2026")] : []),
    ],
    other: i
      ? []
      : [
          {
            id: 875,
            store: "Меридиан",
            remaining: 36000,
            next: "2026-12-24",
            due: 9000,
          },
        ],
  }));
}
export function Demo() {
  const [rows, setRows] = useState(seed),
    [id, select] = useState(null);
  const detail = rows.find((x) => x.id === id);
  async function perform(op, args = {}) {
    if (op === "open") select(args.client);
    if (op === "lookup")
      return { existing: rows.find((x) => x.passport === args.passport)?.id };
    if (op === "add") {
      const client = rows.length + 1;
      setRows([...rows, { ...args, id: client, plans: [], other: [] }]);
      select(client);
    }
    if (op === "plan" || op === "pay") {
      const plans =
        op === "plan"
          ? [
              createDemo(
                1042 + rows.reduce((n, r) => n + r.plans.length, 0),
                args.total,
                args.months,
                args.first.split("-").reverse().join("."),
              ),
              ...detail.plans,
            ]
          : detail.plans.map((p) =>
              p.id === args.plan ? applyPayment(p, args.value) : p,
            );
      setRows(rows.map((r) => (r.id === id ? { ...r, plans } : r)));
      if (op === "plan") return { id: plans[0].id };
    }
  }
  return (
    <Store
      demo
      shop={shop}
      data={{
        clientId: id,
        businessDay: today,
        detail,
        clients: rows.map((r) => ({ ...r, ...statement(r.plans, today) })),
      }}
      perform={perform}
      onBack={() => select(null)}
      onMenu={() => {
        setRows(seed());
        select(null);
      }}
    />
  );
}
