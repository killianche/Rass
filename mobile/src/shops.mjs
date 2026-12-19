import { findVariant } from "./market.mjs";
import {
  exactDealNumber,
  availablePricing,
  priceAllowed,
  withClients,
  phoneKey,
  key,
} from "./store.mjs";
import { workdayDemo } from "./workday.mjs";
export const SHOP_ZONE = "Europe/Moscow";
const demo = {
  name: "Магазин «Север»",
  owner: "Алина",
  phone: "+7 000 000 00 42",
  login: "+7 000 000 00 00",
  address: "ул. Садовая, 12",
};
export const shopInfo = (db) => db.shop ?? demo;
export const validPhone = (n) =>
  /^[+\d ()-]+$/.test(n || "") && /^[78]\d{10}$/.test(n.replace(/\D/g, ""));
export function loadStores(raw) {
  const saved = raw?.shops
    ? raw
    : {
        shops: [{ ...(raw ? withClients(raw) : workdayDemo()), demo: true }],
        active: raw ? 0 : null,
      };
  if (
    !saved.shops.length ||
    saved.shops.some(
      (s) =>
        !Array.isArray(s.deals) ||
        !Array.isArray(s.items) ||
        !Array.isArray(s.clients),
    ) ||
    (saved.active !== null && !saved.shops[saved.active])
  )
    throw Error("Не удалось загрузить магазины");
  for (const shop of saved.shops) {
    if (shop.shop) shop.shop.timeZone = SHOP_ZONE;
    const sample =
      shop.demo &&
      shop.clients.find(
        (c) =>
          c.id === 1 &&
          c.name === "Амир Алиев" &&
          c.phone === "+7 000 000 00 01",
      );
    if (
      sample &&
      !sample.hasPassport &&
      !shop.clients.some((c) => c.demoPassport === "sample-one")
    )
      Object.assign(sample, { hasPassport: true, demoPassport: "sample-one" });
  }
  return saved;
}
// The shortcut never resumes a local account or a staff session.
export function quickDemoStores(raw) {
  if (
    raw !== null &&
    (raw?.shops?.length !== 1 ||
      raw.shops[0]?.demo !== true ||
      raw.shops[0].member)
  ) {
    throw Error("Не удалось загрузить демоверсию");
  }
  return { ...loadStores(raw), active: 0 };
}
export function businessDate(zone = SHOP_ZONE, now = Date.now()) {
  if (typeof zone !== "string" || zone.length > 80 || !zone.trim())
    throw Error("Укажите часовой пояс магазина.");
  try {
    return new Intl.DateTimeFormat("sv-SE", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    throw Error("Проверьте часовой пояс, например Europe/Moscow.");
  }
}
export function normalizeCity(value) {
  const city = value.trim().replace(/ +/g, " ");
  if (
    city &&
    (city.length > 100 ||
      !/[а-яёa-z]/i.test(city) ||
      !/^[а-яёa-z0-9 .’'()-]+$/i.test(city))
  )
    throw Error("Проверьте название города.");
  return city;
}
export function whatsappUrl(value) {
  if (value.length > 24 || !validPhone(value))
    throw Error("Проверьте номер WhatsApp. Укажите +7 и десять цифр.");
  return "https://wa.me/" + phoneKey(value);
}
export function editShop(db, patch) {
  if (patch.timeZone !== undefined && patch.timeZone !== SHOP_ZONE)
    throw Error("Для магазина доступно только московское время.");
  const shop = { ...shopInfo(db), ...patch, timeZone: SHOP_ZONE };
  if (patch.city !== undefined) shop.city = normalizeCity(patch.city);
  if (patch.whatsapp !== undefined) {
    shop.whatsapp = patch.whatsapp.trim();
    if (shop.whatsapp) whatsappUrl(shop.whatsapp);
  }
  if (
    !shop.name.trim() ||
    !shop.owner.trim() ||
    !validPhone(shop.phone) ||
    !validPhone(shop.login)
  )
    throw Error("Проверьте имя, название и телефон.");
  return { ...db, shop };
}
export function shopIndex(all, login) {
  return all.shops.findIndex(
    (s) => phoneKey(shopInfo(s).login) === phoneKey(login),
  );
}
export function addShop(all, { name, owner, login }) {
  if (shopIndex(all, login) >= 0)
    throw Error("Этот номер уже используется для входа.");
  const db = editShop(
    { clients: [], items: [], deals: [] },
    {
      name: name.trim(),
      owner: owner.trim(),
      phone: login,
      login,
      address: "",
    },
  );
  return { shops: [...all.shops, db], active: all.shops.length };
}
export function updateActive(all, fn) {
  const db = all.shops[all.active];
  if (!db) throw Error("Войдите в магазин.");
  const next = fn(db);
  if (db === next) return all;
  const idx = shopIndex(all, shopInfo(next).login);
  if (idx >= 0 && idx !== all.active)
    throw Error("Этот номер уже используется для входа.");
  return {
    ...all,
    shops: all.shops.map((s, i) => (i === all.active ? next : s)),
  };
}
const presets = [
  { id: "standard", name: "Стандарт", months: 6, deposit: 20, pct: 15 },
  { id: "short", name: "Короткая", months: 3, deposit: 0, pct: 8 },
  { id: "year", name: "На год", months: 12, deposit: 30, pct: 25 },
];
export const templates = (db) => db.plans ?? presets;
export const salePlans = (db) =>
  templates(db).filter((t) => priceAllowed(db, t.pricing));
export const defaultPlan = (db) => {
  const plans = salePlans(db);
  return (
    plans.find((t) => t.id === db.primary) ??
    plans[0] ?? {
      id: "once",
      name: "Разовые условия",
      pricing: availablePricing(db)[0],
      months: 6,
      pct: 0,
      deposit: 0,
    }
  );
};
export function savePlan(db, t, primary) {
  const list = templates(db),
    name = t.name.trim();
  if (
    !name ||
    list.some(
      (x) => x.id !== t.id && x.name.toLowerCase() === name.toLowerCase(),
    )
  )
    throw Error("Укажите уникальное название.");
  if (
    !Number.isInteger(t.months) ||
    t.months < 1 ||
    t.months > 120 ||
    ![t.deposit, t.pct].every(
      (v) => Number.isFinite(v) && Math.round(v * 100) / 100 === v,
    ) ||
    !(t.deposit >= 0 && t.deposit < 100 && t.pct >= 0 && t.pct <= 100)
  )
    throw Error("Проверьте срок, платёж и наценку.");
  if (!priceAllowed(db, t.pricing) || (t.pricing === "fixed" && t.pct !== 0))
    throw Error("Выберите доступный способ расчёта.");
  const plan = { ...t, name, id: t.id ?? key() };
  return {
    ...db,
    plans: t.id ? list.map((p) => (p.id === t.id ? plan : p)) : [...list, plan],
    primary: primary ? plan.id : db.primary,
  };
}
export function lookup(db, query) {
  const number = exactDealNumber(query);
  if (number !== null)
    return {
      clients: [],
      items: [],
      deals: db.deals.filter((d) => String(d.id) === number),
    };
  const q = query.toLowerCase().trim(),
    digits = q.replace(/\D/g, "");
  const match = (s) =>
    String(s ?? "")
      .toLowerCase()
      .includes(q);
  const clients = db.clients
    .filter((c) => !c.archivedAt)
    .filter(
      (c) =>
        match(c.name) ||
        (digits &&
          /^[+\d ()-]+$/.test(q) &&
          [c.phone, c.other].some(
            (n) => phoneKey(n).includes(digits) || phoneKey(n) === phoneKey(q),
          )),
    );
  const ids = new Set(clients.map((c) => c.id));
  const items = db.items
    .filter((x) => !x.archivedAt)
    .filter((x) => findVariant(x, q) >= 0);
  const deals = db.deals.filter(
    (d) =>
      ids.has(d.clientId) ||
      match(d.client) ||
      match(d.name) ||
      match(d.id) ||
      match(d.spec),
  );
  return { clients, items, deals };
}
