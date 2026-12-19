// Isolated rehearsal. Only these two fictional sales are passed to the domain commands.
import { applyCommand } from "./commands.mjs";
import { day } from "./store.mjs";
import { dayTotals } from "./workday.mjs";

export const steps = [
  ["09:00", "Продажа товара", "Адам · Первый платёж", 20000],
  ["09:15", "Услуга", "Диана · Без аванса", 0],
  ["10:00", "Ответ не получен", "Адам · Карта · Проверка", null],
  ["10:01", "Платёж найден", "Карта · Один платёж", 15000],
  ["12:00", "Платёж за услугу", "Диана · Наличные", 5000],
  ["12:05", "Исправлено до 3 000 ₽", "По квитанции · Без выдачи", -2000],
  ["14:00", "Услуга отменена", "Возврат наличными", -3000],
  ["17:00", "Платёж за товар", "Адам · Перевод", 55000],
  ["17:05", "Цена снижена", "Владелец · Без поступления", -10000],
];

export function practiceDay(count) {
  let db = {
    shop: { name: "Север", owner: "Алина" },
    deals: [],
    clients: [{ id: 1, name: "Амир" }],
    items: [
      { id: 1, unit: "шт.", name: "Телефон", variants: [["", 100000]] },
      { id: 2, unit: "услуга", name: "Установка", variants: [["", 10000]] },
    ],
  };
  const run = (type, data) => {
    db = applyCommand(db, { type, data });
  };
  const sell = (item, deposit) => {
    run("deal", {
      key: "demo" + item,
      clientId: 1,
      item,
      qty: 1,
      variant: 0,
      deposit,
      depositMethod: "Наличные",
      months: 4,
      pct: 0,
      pricing: "balance",
    });
    return db.deals[0].id;
  };
  const pay = (id, key, value, method, replaces) =>
    run("payment", {
      id,
      event: {
        key,
        value,
        method,
        date: day,
        ...(replaces ? { replaces, reason: "По квитанции" } : {}),
      },
    });
  const item = count >= 1 && sell(1, 20000);
  const service = count >= 2 && sell(2, 0);
  // The unresolved receipt is not part of the confirmed ledger.
  if (count >= 4) pay(item, "card", 15000, "Карта");
  if (count >= 5) pay(service, "cash", 5000, "Наличные");
  if (count >= 6) pay(service, "fix", 3000, "Наличные", "cash");
  if (count >= 7)
    run("close", {
      id: service,
      input: {
        kind: "end",
        value: 3000,
        retained: 0,
        reason: "Услуга отменена",
        method: "Наличные",
        confirmed: true,
      },
    });
  if (count >= 8) pay(item, "transfer", 55000, "Перевод");
  if (count >= 9)
    run("settle", {
      id: item,
      value: 90000,
      reason: "Согласовано с клиентом",
      confirmed: true,
    });
  return dayTotals(db, day);
}
