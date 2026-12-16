// Local examples for the simulator. Never loaded into a connected shop.
import { day, dayAfterMonths } from "./store.mjs";
const client = { kind: "client" },
  item = { kind: "item" };
export const archiveScreens = {
  arClients: ["Clients", { more: true }],
  arPerson: ["ClientCard", { id: 13 }],
  arPersonConfirm: ["ArchiveConfirm", { ...client, id: 13 }],
  arPeople: ["ArchiveList", client],
  arCustomer: ["ArchiveCard", { ...client, id: 13 }],
  arBlocked: ["ArchiveConfirm", { ...client, id: 1 }],
  arConflict: [
    "ClientForm",
    { example: { name: "Амир Алиев", phone: "+7 000 000 18 32" } },
  ],
  arCheck: ["ArchiveCard", { ...client, id: 14, fromForm: true }],
  arCatalog: ["Catalog", {}],
  arProduct: ["Item", { id: 2 }],
  arConfirm: ["ArchiveConfirm", { ...item, id: 2 }],
  arUndo: ["Catalog", { archiveNotice: { ...item, id: 2, archived: true } }],
  arList: ["ArchiveList", item],
  arRestore: ["ArchiveCard", { ...item, id: 2 }],
  arService: ["ArchiveCard", { ...item, id: 9 }],
  arDone: ["Catalog", { archiveNotice: { ...item, id: 2, archived: false } }],
  arEmpty: ["ArchiveList", item],
};
export function archiveSample(db, page) {
  const old = "2026-11-23";
  const archived = ["arUndo", "arList", "arRestore"].includes(page);
  const clients = [
    {
      id: 13,
      name: "Лейла Хасанова",
      phone: "+7 000 000 21 40",
      ...(["arPeople", "arCustomer"].includes(page) ? { archivedAt: day } : {}),
    },
    ...db.clients,
    { id: 14, name: "Марат Орлов", phone: "+7 000 000 18 32", archivedAt: old },
  ];
  const items = db.items
    .slice(0, 5)
    .map((r) => (r.id === 2 && archived ? { ...r, archivedAt: day } : r));
  if (page !== "arEmpty")
    items.push(
      { ...items[4], id: 8, archivedAt: old, name: "Радиатор Classic" },
      {
        ...items[3],
        id: 9,
        name: "Промывка системы",
        desc: "Промывка системы отопления.",
        variants: [["Один контур", 4500]],
        archivedAt: old,
      },
    );
  const closed = [13, 14].map((clientId) => {
    const start = "2026-04-12";
    return {
      ...db.deals[0],
      id: 100 + clientId + 50,
      clientId,
      client: clients.find((c) => c.id === clientId).name,
      start,
      spec: "256 ГБ",
      total: 72000,
      deposit: 12000,
      price: 72000,
      parts: Array(6).fill(10000),
      events: Array.from({ length: 6 }, (_, i) => ({
        key: "demo-" + clientId + "-" + i,
        value: 10000,
        date: dayAfterMonths(start, i + 1),
      })),
    };
  });
  return { ...db, clients, items, deals: [...closed, ...db.deals] };
}
