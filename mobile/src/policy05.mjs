// Candidate policy from Rass Logic 05. Its minor units are not interchangeable
// with legacy contract amounts in whole roubles. Never reinterpret saved sales.
import { validDate } from "./store.mjs";
function check(ok) {
  if (!ok) throw Error("Проверьте сумму, ставку, количество и даты графика.");
}
function integer(n, min = 0, max = Number.MAX_SAFE_INTEGER) {
  check(Number.isSafeInteger(n) && n >= min && n <= max);
  return n;
}
export function decimalHundredths(text) {
  check(typeof text === "string" && /^\d{1,14}([.,]\d{1,2})?$/.test(text));
  const [whole, fraction = ""] = text.split(/[.,]/);
  return integer(Number(whole + fraction.padEnd(2, "0")));
}
export function splitKopecks(due, months) {
  integer(months, 1, 36);
  integer(due, months);
  const regular = Number(BigInt(due) / BigInt(months));
  return Array.from({ length: months }, (_, i) =>
    i === months - 1 ? due - regular * i : regular,
  );
}
// The unit price and deposit are kopecks. Quantity and rate are hundredths.
export function priceInKopecks({ unit, quantity, deposit, rate, months }) {
  integer(unit, 1);
  integer(quantity, 1, 9999900);
  integer(rate, 0, 10000);
  const base = integer(
    Number((BigInt(unit) * BigInt(quantity) + 50n) / 100n),
    1,
  );
  integer(deposit, 0, base - 1);
  const markup = integer(
    Number((BigInt(base - deposit) * BigInt(rate) + 5000n) / 10000n),
  );
  const total = integer(base + markup),
    due = total - deposit;
  return { base, markup, total, due, parts: splitKopecks(due, months) };
}
export function localDay(instant, timeZone) {
  check(typeof timeZone === "string" && !!timeZone);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(instant));
  const dict = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return [dict.year, dict.month, dict.day].join("-");
}
export function scheduledBalance(rows, paid, today) {
  check(Array.isArray(rows) && rows.length > 0 && validDate(today));
  let last = "",
    rest = 0,
    late = 0,
    days = 0,
    count = 0,
    left = integer(paid);
  for (const { date, value } of rows) {
    check(validDate(date) && date > last);
    last = date;
    const remaining = Math.max(0, integer(value, 1) - left);
    left = Math.max(0, left - value);
    rest = integer(rest + remaining);
    if (remaining && date < today) {
      if (!count) days = (Date.parse(today) - Date.parse(date)) / 86400000;
      count++;
      late += remaining;
    }
  }
  check(left === 0);
  return { rest, late, days, count };
}
