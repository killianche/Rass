import { negotiable } from "../mobile/src/market.mjs";
import { report } from "../mobile/src/workday.mjs";
import {
  setBusinessDay,
  summary,
  quantityPrice,
  correctionDeadline,
} from "../mobile/src/store.mjs";
export function allowed(db, member, { type, data: x }) {
  const has = (k) => member.rights.includes(k);
  switch (type) {
    case "familyReview":
      return has("clients");
    case "client":
      return has("clients") && !x?.id;
    case "bulk":
      return (
        has("catalog") &&
        ["hide", "disable", "enable", "prices"].includes(x?.operation)
      );
    case "item":
      return has("catalog");
    case "payment":
      return has("payments") && (!x?.event?.replaces || has("correctOwn"));
    case "deal": {
      if (x?.draftKey) return false;
      if (!has("sales")) return false;
      if (x?.lines !== undefined) {
        if (has("catalog")) return true;
        const items = new Map(db.items.map((i) => [i.id, i]));
        return (
          Array.isArray(x.lines) &&
          x.lines.every((l) => {
            if (!l || !Number.isInteger(l.variant) || typeof l.qty !== "number")
              return false;
            const item = items.get(l.item);
            if (negotiable(item)) return true;
            const rate = item?.variants[l.variant]?.[1];
            return (
              rate != null &&
              (l.unitRate === undefined || l.unitRate === rate) &&
              l.price === quantityPrice(rate, l.qty)
            );
          })
        );
      }
      const price = db.items.find((i) => i.id === x?.item)?.variants[
        x?.variant
      ]?.[1];
      return (
        has("catalog") ||
        negotiable(db.items.find((i) => i.id === x?.item)) ||
        x?.price === undefined ||
        (typeof x.qty === "number" && x.price === quantityPrice(price, x.qty))
      );
    }
    default:
      return false;
  }
}
// Only the latest ordinary receipt created by this staff account is editable.
// Never infer authorship from a display name or expose another account's keys.
function own(member, e, now = Date.now()) {
  return (
    member.rights.includes("payments") &&
    member.rights.includes("correctOwn") &&
    e.actorId === member.id &&
    correctionDeadline(e) > now &&
    e.value > 0 &&
    !e.transferred &&
    !e.related
  );
}
export function staffCorrection(db, member, data, now = Date.now()) {
  const d = db.deals.find((d) => d.id === data.id),
    e = data.event;
  const old = d?.events.find((r) => r.key === e.replaces);
  if (
    !old ||
    !own(member, old, now) ||
    d.returned ||
    !summary(d).rest ||
    !Number.isSafeInteger(e.value) ||
    e.value < 1 ||
    e.date !== old.date ||
    typeof e.reason !== "string" ||
    !e.reason.trim() ||
    !e.method ||
    (e.method === (old.method || "Наличные") && e.value === old.value) ||
    Object.hasOwn(e, "memo") ||
    Object.hasOwn(e, "photo")
  )
    return false;
  return old;
}
export function project(state, member) {
  if (!member) return state;
  const { db } = state,
    has = (k) => member.rights.includes(k);
  const view = {
    member,
    shop: {
      name: db.shop.name,
      timeZone: db.shop.timeZone,
      ...(db.shop.passportRequired ? { passportRequired: true } : {}),
    },
    deals: [],
    clients: [],
    items: [],
  };
  if (has("sales") || has("catalog"))
    view.items = db.items.filter(
      (i) => !i.archivedAt && (has("catalog") || i.visibility !== "disabled"),
    );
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
    view.pricing = db.pricing;
    view.primary = db.primary;
  }
  setBusinessDay(state.day);
  const canSeeTotals = has("reports") && has("correctOwn");
  const totals = new Map();
  if (canSeeTotals)
    for (const m of report(db).movements)
      if (m.value > 0) totals.set(m.date, (totals.get(m.date) || 0) + m.value);
  if (has("payments")) {
    const phones = new Map(db.clients.map((c) => [c.id, c.phone]));
    view.queue = db.deals
      .filter((d) => !d.refundRequest && summary(d).rest > 0)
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
            .map((e) => ({
              value: e.value,
              date: e.date,
              method: e.method || "Наличные",
              ...(has("correctOwn") &&
              e.actorId === member.id &&
              correctionDeadline(e) &&
              correctionDeadline(e) <= Date.now()
                ? { correctionExpired: true }
                : {}),
              ...(own(member, e)
                ? {
                    key: e.key,
                    editableUntil: correctionDeadline(e),
                    ...(canSeeTotals ? { dayTotal: totals.get(e.date) } : {}),
                  }
                : {}),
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
