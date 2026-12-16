const offline = "Нет ответа от сервера. Проверьте подключение.";
export function makeClient({
  url,
  vault,
  uuid,
  request = fetch,
  timeout = 20000,
}) {
  if (
    !/^https:\/\/[^/?#@\s]+(?:\/[^?#]*)?$/.test(url) &&
    !/^http:\/\/(127\.0\.0\.1|localhost|10\.0\.2\.2):\d+\/v1$/.test(url)
  )
    throw Error("Нужен HTTPS-адрес сервера.");
  const sessionKey = "rass.session.v2",
    pendingKey = () =>
      "rass.pending.v2." + shopId + (memberId ? ".staff." + memberId : "");
  let token, shopId, memberId;
  async function call(route, body, authenticated = true) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeout);
    try {
      const response = await request(url + "/" + route, {
        method: body ? "POST" : "GET",
        redirect: "error",
        signal: abort.signal,
        headers: {
          "Content-Type": "application/json",
          ...(authenticated ? { Authorization: "Bearer " + token } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const value = await response.json();
      if (!response.ok)
        throw Object.assign(Error(value.error || "Ошибка сервера."), {
          status: response.status,
        });
      return value;
    } catch (e) {
      if (e.status) throw e;
      throw Error(offline);
    } finally {
      clearTimeout(timer);
    }
  }
  function validate(s) {
    if (
      !s.db?.shop ||
      ![s.db.items, s.db.clients, s.db.deals].every(Array.isArray) ||
      s.shopId !== shopId ||
      s.db.member?.id !== memberId ||
      !Number.isSafeInteger(s.version) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(s.day)
    )
      throw Error("Проверьте адрес сервера и магазин.");
    return s;
  }
  async function forget() {
    token = undefined;
    shopId = memberId = undefined;
    await vault.deleteItemAsync(sessionKey);
  }
  async function read() {
    const raw = await vault.getItemAsync(pendingKey());
    const p = raw && JSON.parse(raw);
    if (p && p.url === url && p.shopId === shopId) {
      const result = validate(await call("status/" + p.id));
      await vault.deleteItemAsync(pendingKey());
      return { ...result, reconciled: true };
    }
    return validate(await call("state"));
  }
  return {
    read,
    forget,
    async health() {
      const result = await call("health", undefined, false);
      if (result.ok !== true) throw Error("Проверьте адрес сервера Rass.");
      return result;
    },
    async auth(route, input) {
      const { token: ticket, ...s } = await call(
        route,
        route === "employee" ? { ...input, liveRights: true } : input,
        false,
      );
      if (route === "owner-code" && typeof s.challenge === "string")
        return { challenge: s.challenge, retryAfter: s.retryAfter };
      if (route === "owner-verify" && typeof s.registration === "string")
        return { registration: s.registration };
      if (s.smsRequired) return { smsRequired: true };
      if (!ticket || !s.shopId) throw Error("Проверьте адрес сервера.");
      token = ticket;
      shopId = s.shopId;
      memberId = s.db?.member?.id;
      validate(s);
      await vault.setItemAsync(
        sessionKey,
        JSON.stringify({ url, token, shopId, memberId }),
      );
      if (
        (route === "login" ||
          route === "employee" ||
          route === "owner-verify") &&
        (await vault.getItemAsync(pendingKey()))
      )
        return read();
      return s;
    },
    async restore() {
      const raw = await vault.getItemAsync(sessionKey);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      if (saved.url !== url) return null;
      token = saved.token;
      shopId = saved.shopId;
      memberId = saved.memberId;
      try {
        return await read();
      } catch (e) {
        if (e.status !== 401) throw e;
        await forget();
        if (e.message === "Доступ закрыт.") throw e;
        return null;
      }
    },
    async save(state, command) {
      if (state.shopId !== shopId || !token) throw Error("Войдите заново.");
      const last = await vault.getItemAsync(pendingKey());
      if (last && JSON.parse(last).url === url)
        throw Error("Сначала проверьте предыдущую запись.");
      const id = uuid();
      await vault.setItemAsync(
        pendingKey(),
        JSON.stringify({ url, shopId, id }),
      );
      try {
        const result = validate(
          await call("commands", {
            ...command,
            id,
            version: state.version,
            day: state.day,
          }),
        );
        await vault.deleteItemAsync(pendingKey());
        return result;
      } catch (e) {
        if (e.status >= 400 && e.status < 500) {
          await vault.deleteItemAsync(pendingKey());
          throw e;
        }
        const checked = await read();
        if (!checked.applied)
          throw Error(
            "Сервер пока не подтвердил запись. Обновите данные перед повтором.",
          );
        return checked;
      }
    },
    verifyStaff: (input) => call("employee-check", input),
    checkSession: () => call("session"),
    lookup: (number) => call("lookup/" + number),
    async phone(input) {
      return validate(await call("phone", input));
    },
    image(photo) {
      if (!photo?.startsWith?.("media:")) return { uri: photo };
      return {
        uri: url + "/images/" + photo.slice(6),
        headers: { Authorization: "Bearer " + token },
        cache: "reload",
      };
    },
    async logout() {
      try {
        await call("logout", {});
      } finally {
        await forget();
      }
    },
  };
}
