import { day, key, money, summary } from "./store.mjs";
import { shift, taskFor } from "./workday.mjs";

export const callPrompt = "Напомни завтра в 11:00 позвонить клиенту";
export const checkPrompt = "Проверить последний платёж";

// A closed list of local intents. Neither the prompt nor a recording is a command.
export function propose(db, clientId, id, text) {
  const d = db.deals.find((x) => x.id === id && x.clientId === clientId);
  if (db.member || db.actingAs || !d || d.returned || d.refundRequest)
    throw Error("Эта рассрочка недоступна.");
  const q = text
    .toLowerCase()
    .trim()
    .replace(/\s+/gu, " ")
    .replace(/[.?!]$/, "");
  const before = summary(d);
  const base = { db, day, before };
  if (/^(?:покажи |какой |текущий )?остаток$/.test(q)) return base;
  const call =
    /^напомни завтра в ([01]\d:[0-5]\d|2[0-3]:[0-5]\d) позвонить(?: клиенту)?$/.exec(
      q,
    );
  if (call) {
    if (!before.rest) throw Error("Рассрочка уже закрыта.");
    const task = taskFor(d);
    if (task && !task.done)
      throw Error("Уже есть открытая задача. Проверьте её в разделе «Задачи».");
    const input = {
      key: key(),
      kind: "Перезвонить",
      date: shift(day, 1),
      time: call[1],
      note: "Напоминание из помощника",
    };
    return { ...base, type: "conversation", data: { id, input } };
  }
  const cancel =
    /^последние (\d+(?: \d{3})*)(?: (?:₽|рублей))? клиент не оплачивал\. пересчитай остаток$/.exec(
      q,
    );
  if (!cancel)
    throw Error(
      "Выберите подсказку или напишите «Покажи остаток». Для звонка укажите «Напомни завтра в 11:00 позвонить клиенту».",
    );
  const last = latest(d);
  if (Number(cancel[1].replace(/ /g, "")) !== last.value)
    throw Error(
      "Сумма не совпадает. Последний платёж — " + money(last.value) + ".",
    );
  const event = {
    key: key(),
    replaces: last.key,
    date: last.date,
    method: last.method || "Наличные",
    value: 0,
    reason: "Ошибочный платёж · подтверждено в помощнике",
  };
  const after = summary({ ...d, events: d.events.filter((e) => e !== last) });
  return { ...base, type: "payment", data: { id, event }, after, last };
}

function latest(d) {
  // Never skip a void or transferred receipt to target an earlier payment.
  const last = d.events.find((e) => e.value != null);
  if (
    !last?.key ||
    !last.value ||
    last.related ||
    last.transferred ||
    last.previous ||
    last.replaces ||
    d.events.some(
      (e) =>
        e !== last &&
        e.value &&
        (e.date > last.date ||
          (e.date === last.date && e.value === last.value)),
    )
  )
    throw Error("Откройте историю и выберите нужный платёж вручную.");
  return last;
}
export function paymentPrompt(d) {
  return (
    "Последние " +
    money(latest(d).value) +
    " клиент не оплачивал. Пересчитай остаток."
  );
}
