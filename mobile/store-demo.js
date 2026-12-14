import { daybook } from "./daybook.mjs";
import React, { useState } from "react";
import { Store } from "./store-screen";
import { demoPlan, changeDemo, createDemo } from "./schedule.mjs";
import { statement } from "./store.mjs";
const shop = { name: "Орбита", role: "owner", verified: true, id: 1 };
const today = "2026-12-13";
const teamSeed = [
  { id: 1, name: "Роман Алиев", role: "owner" },
  { id: 2, name: "Анна Орлова", role: "edit" },
];
const sampleNote = {
  id: 1,
  author: 2,
  employee: teamSeed[1].name,
  created: today,
  kind: "note",
  name: "Адам Аушев",
  data: { text: "Клиент перезвонит после обеда." },
};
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
    notes: i === 0 ? [{ ...sampleNote, text: sampleNote.data.text }] : [],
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
  const [events, log] = useState([sampleNote]);
  const [team, setTeam] = useState(teamSeed);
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
    if (op === "activity")
      return {
        items: args.employee
          ? events.filter((x) => x.author === args.employee)
          : events,
      };
    if (op === "role" || op === "remove") {
      const target = team.find((m) => m.id === args.id && m.role !== "owner");
      if (!target || (op === "role" && !["edit", "read"].includes(args.role)))
        throw Error("Проверьте права сотрудника");
      setTeam(
        op === "remove"
          ? team.filter((m) => m !== target)
          : team.map((m) => (m === target ? { ...m, role: args.role } : m)),
      );
      log([
        {
          id: events.length + 1,
          author: 1,
          employee: teamSeed[0].name,
          created: today,
          kind: op,
          name: target.name,
          data: { role: args.role },
        },
        ...events,
      ]);
      return;
    }
    if (!["plan", "pay", "terms", "correct", "note", "promise"].includes(op))
      return;
    const prev = detail.plans.find((p) => p.id === args.plan);
    const created =
      op === "plan"
        ? createDemo(
            1042 + rows.reduce((n, r) => n + r.plans.length, 0),
            args.total,
            args.months,
            args.first.split("-").reverse().join("."),
            args.deposit,
          )
        : null;
    const event = {
      id: events.length + 1,
      author: 1,
      employee: teamSeed[0].name,
      created: today,
      kind: op,
      name: detail.name,
      plan: created?.id || args.plan,
      data:
        op === "plan"
          ? { value: args.total, deposit: args.deposit }
          : op === "terms"
            ? { ...args, previous: { ...prev, deposit: prev.deposit || 0 } }
            : op === "correct"
              ? {
                  ...args,
                  previous: prev.payments.find((x) => x.id === args.payment)
                    .value,
                }
              : args,
    };
    const next =
      op === "note"
        ? {
            ...detail,
            notes: [{ ...event, text: args.text }, ...(detail.notes || [])],
          }
        : {
            ...detail,
            plans: created
              ? [created, ...detail.plans]
              : detail.plans.map((p) =>
                  p.id === args.plan ? changeDemo(p, op, args) : p,
                ),
          };
    setRows(rows.map((row) => (row.id === id ? next : row)));
    log([event, ...events]);
    return { id: event.plan };
  }
  return (
    <Store
      demo
      shop={shop}
      data={{
        team,
        clientId: id,
        businessDay: today,
        detail,
        clients: rows.map((r) => ({
          ...r,
          ...statement(r.plans, today),
          ...daybook(r.plans, today),
        })),
      }}
      perform={perform}
      onBack={() => select(null)}
      onMenu={() => {
        setRows(seed());
        log([sampleNote]);
        setTeam(teamSeed);
        select(null);
      }}
    />
  );
}
