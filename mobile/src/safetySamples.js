import { day } from "./store.mjs";
const history = ["ReceiptHistory", { id: 124 }],
  deal = ["Deal", { id: 124 }],
  check = ["PaymentCheck", { id: 124 }];
export const safetyScreens = {
  safeHistory: history,
  safeDetail: ["ReceiptDetail", { id: 124, edit: "fix" }],
  safeEqual: history,
  safeVoid: history,
  safeWait: check,
  safeHold: deal,
  safeDone: deal,
  safeMiss: deal,
  safeRetry: check,
  safePlain: history,
};
export function safetySample(db, page) {
  const original = {
    key: "original",
    date: day,
    recorded: day,
    loggedAt: Date.parse(day + "T10:42:00+03:00"),
    method: "Наличные",
    actor: "Диана",
    value: 5000,
  };
  const second = {
    ...original,
    key: "second",
    actor: "Вы",
    loggedAt: Date.parse(day + "T11:24:00+03:00"),
  };
  const fix = {
    ...second,
    key: "fix",
    value: 3000,
    reason: "В квитанции указано 3 000 ₽",
    previous: original,
    replaces: original.key,
  };
  const events =
    {
      safeHistory: [fix],
      safeDetail: [fix],
      safeEqual: [second, original],
      safeVoid: [{ ...fix, value: 0, reason: "Платёж внесли по ошибке" }],
      safeDone: [second],
      safePlain: [original],
    }[page] || [];
  const d = {
    ...db.deals.find((x) => x.id === 124),
    total: 30000,
    deposit: 15000,
    parts: [5000, 5000, 5000],
    start: "2026-11-10",
    dates: undefined,
    events,
    spec: "128 ГБ",
  };
  const missing = page === "safeMiss" || page === "safeRetry";
  return {
    db: { ...db, deals: [d] },
    pending: events.length
      ? undefined
      : {
          dealId: d.id,
          event: second,
          status: missing ? "missing" : "waiting",
          canRetry: missing,
        },
    verified: page === "safeDone" ? { dealId: d.id, value: 5000 } : undefined,
  };
}
