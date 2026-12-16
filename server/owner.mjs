import { randomBytes, randomInt, createHash } from "node:crypto";
import { validPhone } from "../mobile/src/shops.mjs";
import { phoneKey } from "../mobile/src/store.mjs";
const ticket = () => randomBytes(32).toString("hex");
const digest = (s) => createHash("sha256").update(s).digest("hex");
function check(ok, status, message) {
  if (!ok) throw Object.assign(Error(message), { status });
}

// Delivery, confirmation and account creation have separate single-use proofs.
export function ownerAccess({ sendCode, verified, create }) {
  const pending = new Map(),
    registrations = new Map(),
    windows = new Map();
  const expired = "Код истёк. Запросите новый.";
  return async (route, data, ip) => {
    check(
      sendCode,
      503,
      "Отправка СМС пока не подключена. Воспользуйтесь входом по паролю.",
    );
    check(
      typeof data.phone === "string" && validPhone(data.phone),
      422,
      "Проверьте номер телефона.",
    );
    const phone = phoneKey(data.phone),
      now = Date.now();
    for (const map of [pending, registrations, windows])
      for (const [key, item] of map) if (item.until <= now) map.delete(key);
    if (route === "owner-code") {
      const prev = pending.get(phone);
      check(
        !prev || now - prev.sent >= 30000,
        429,
        "Запросите код через 30 секунд.",
      );
      for (const [key, max] of [
        ["phone/" + phone, 5],
        ["ip/" + ip, 20],
        ["total", 300],
      ]) {
        const bucket = windows.get(key) ?? { count: 0, until: now + 3600000 };
        windows.set(key, bucket);
        check(
          ++bucket.count <= max,
          429,
          "Слишком много запросов. Повтор через " +
            Math.ceil((bucket.until - now) / 1000) +
            " с.",
        );
      }
      const code = String(randomInt(10000)).padStart(4, "0"),
        challenge = ticket();
      const row = {
        challenge,
        hash: digest(challenge + code),
        sent: now,
        until: now + 300000,
        tries: 0,
      };
      pending.set(phone, row);
      try {
        await sendCode(phone, code);
      } catch {
        if (pending.get(phone) === row) pending.delete(phone);
        check(false, 503, "Не удалось доставить СМС. Повторите позже.");
      }
      return { challenge, retryAfter: 30 };
    }
    if (route === "owner-verify") {
      const row = pending.get(phone);
      check(
        row && row.challenge === data.challenge && row.tries < 5,
        401,
        expired,
      );
      row.tries++;
      check(
        typeof data.code === "string" &&
          row.hash === digest(row.challenge + data.code),
        401,
        row.tries >= 5
          ? "Попытки исчерпаны. Запросите новый код."
          : "Код не подошёл. Попробуйте ещё раз.",
      );
      pending.delete(phone);
      const known = verified(phone);
      if (known) return known;
      const registration = ticket();
      registrations.set(phone, {
        hash: digest(registration),
        until: now + 600000,
      });
      return { registration };
    }
    const row = registrations.get(phone);
    check(
      row &&
        typeof data.registration === "string" &&
        row.hash === digest(data.registration),
      401,
      "Подтвердите номер заново.",
    );
    check(
      typeof data.name === "string" &&
        data.name.trim() &&
        data.name.length <= 150,
      422,
      "Укажите название магазина.",
    );
    const account = create(phone, data.name.trim(), data.timeZone);
    registrations.delete(phone);
    return account;
  };
}
