import { report } from "../mobile/src/workday.mjs";
import { setBusinessDay, summary } from "../mobile/src/store.mjs";
export function allowed(db, member, { type, data: x }) {
  const has = (k) => member.rights.includes(k);
  switch (type) {
    case "client":
      return has("clients") && !x?.id;
    case "item":
      return has("catalog");
    case "payment":
      return has("payments") && !x?.event?.replaces;
    case "deal": {
      if (x?.draftKey) return false;
      if (!has("sales")) return false;
      const price = db.items.find((i) => i.id === x?.item)?.variants[
        x?.variant
      ]?.[1];
      return (
        has("catalog") || x?.price === undefined || x.price === price * x.qty
      );
    }
    default:
      return false;
  }
}
export function project(state, member) {
  if (!member) return state;
  const { db } = state,
    has = (k) => member.rights.includes(k);
  const view = {
    member,
    shop: { name: db.shop.name },
    deals: [],
    clients: [],
    items: [],
  };
  if (has("sales") || has("catalog"))
    view.items = db.items.filter((i) => !i.archivedAt);
  if (has("sales") || has("clients")) {
    view.clients = db.clients
      .filter((c) => !c.archivedAt)
      .map(({ id, name, phone }) => ({
        id,
        name,
        phone,
      }));
  }
  if (has("sales")) {
    view.sales = db.deals
      .filter((d) => d.actorId === member.id && !d.returned)
      .map(({ id, name, client, start, photo, icon, total }) => ({
        id,
        name,
        client,
        start,
        photo,
        icon,
        total,
      }));
    view.plans = db.plans;
    view.primary = db.primary;
  }
  setBusinessDay(state.day);
  if (has("payments")) {
    const phones = new Map(db.clients.map((c) => [c.id, c.phone]));
    view.queue = db.deals
      .filter((d) => summary(d).rest > 0)
      .map(
        ({
          id,
          clientId,
          client,
          name,
          spec,
          start,
          total,
          deposit,
          parts,
          dates,
          events,
        }) => ({
          id,
          clientId,
          client,
          phone: phones.get(clientId),
          name,
          spec,
          start,
          total,
          deposit,
          parts,
          dates,
          events: events
            .filter((e) => e.value)
            .map(({ value, date, method }) => ({
              value,
              date,
              method: method || "Наличные",
            })),
        }),
      );
  }
  if (has("reports")) {
    const { debt, late, sold, received, balances, overdue, income } = report(
      db,
      2,
    );
    view.reports = {
      debt,
      late,
      sold,
      received,
      open: balances.length,
      overdue: overdue.length,
      today: income
        .filter((r) => r.date === state.day)
        .reduce((n, r) => n + r.value, 0),
    };
  }
  return { ...state, db: view };
}
