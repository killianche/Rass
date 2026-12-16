import { report } from "../mobile/src/workday.mjs";
import { setBusinessDay } from "../mobile/src/store.mjs";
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
  if (has("sales") || has("catalog")) view.items = db.items;
  if (has("sales")) {
    view.clients = db.clients.map(({ id, name, phone }) => ({
      id,
      name,
      phone,
    }));
    view.plans = db.plans;
    view.primary = db.primary;
  }
  if (has("reports")) {
    setBusinessDay(state.day);
    const { debt, late, sold, received } = report(db, 2);
    view.reports = { debt, late, sold, received };
  }
  return { ...state, db: view };
}
