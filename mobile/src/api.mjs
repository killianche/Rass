export const checkDelay = (n) => Math.min(60000, 12000 * 2 ** Math.min(n, 3));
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
  let token,
    shopId,
    memberId,
    attachment,
    writing = false;
  const paymentKey = () =>
    pendingKey() +
    ".payment." +
    Array.from(url, (c) => c.charCodeAt(0).toString(16)).join("-");
  async function pendingPayment() {
    const raw = await vault.getItemAsync(paymentKey());
    return raw ? JSON.parse(raw) : null;
  }
  function pendingState(state, attempt, status) {
    const { id, data, photo, version, day } = attempt;
    const event = { ...data.event };
    if (photo && attachment?.id === id) event.photo = attachment.data;
    const pending = {
      id,
      dealId: data.id,
      event,
      ...(data.confirmed ? { confirmed: true } : {}),
      status,
      missingPhoto: !!photo && !event.photo,
      canRetry:
        status === "missing" &&
        state.day === day &&
        state.version === version &&
        (!photo || !!event.photo),
    };
    return { ...state, reconciled: false, receipt: undefined, pending };
  }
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
    attachment = undefined;
    token = undefined;
    shopId = memberId = undefined;
    await vault.deleteItemAsync(sessionKey);
  }
  async function read() {
    const attempt = await pendingPayment();
    if (attempt) {
      const result = validate(
        await call("status/" + attempt.id, { type: "payment" }),
      );
      if (result.checked !== attempt.id || typeof result.applied !== "boolean")
        throw Error(offline);
      const revoked =
        result.db.member && !result.db.member.rights.includes("payments");
      if (result.applied || revoked) {
        await vault.deleteItemAsync(paymentKey());
        attachment = undefined;
        return {
          ...result,
          reconciled: true,
          ...(!revoked
            ? {
                receipt: {
                  dealId: attempt.data.id,
                  value: attempt.data.event.value,
                },
              }
            : {}),
        };
      }
      return pendingState(result, attempt, "missing");
    }
    const raw = await vault.getItemAsync(pendingKey());
    const p = raw && JSON.parse(raw);
    if (p && p.url === url && p.shopId === shopId) {
      const result = validate(await call("status/" + p.id));
      await vault.deleteItemAsync(pendingKey());
      return { ...result, reconciled: true };
    }
    return validate(await call("state"));
  }
  async function sendPayment(state, data) {
    const previous = state.pending ? await pendingPayment() : null;
    const lastAttachment = attachment;
    const id = uuid(),
      { version, day } = state;
    const attempt = { id, version, day, data };
    // Keep large inline photos out of SecureStore. A restart requires reattachment.
    if (data.event.photo?.startsWith("data:")) {
      const { photo, ...event } = data.event;
      attachment = { id, data: photo };
      attempt.data = { ...data, event };
      attempt.photo = true;
    }
    await vault.setItemAsync(paymentKey(), JSON.stringify(attempt));
    try {
      const result = validate(
        await call("commands", { type: "payment", data, id, version, day }),
      );
      await vault.deleteItemAsync(paymentKey());
      attachment = undefined;
      return result;
    } catch (e) {
      if (e.status >= 400 && e.status < 500 && e.status !== 408) {
        if (previous) {
          await vault.setItemAsync(paymentKey(), JSON.stringify(previous));
          attachment = lastAttachment;
        } else {
          await vault.deleteItemAsync(paymentKey());
          attachment = undefined;
        }
        throw e;
      }
      try {
        return await read();
      } catch (check) {
        if (check.status === 401) throw check;
        return pendingState(state, attempt, "waiting");
      }
    }
  }
  async function resolvePayment(id, retry) {
    if (writing || !token) throw Error("Проверьте запись.");
    writing = true;
    try {
      const current = await read();
      if (current.reconciled) return current;
      if (!current.pending || id !== current.pending.id)
        throw Error("Статус уже изменился. Обновите данные.");
      if (retry) {
        if (!current.pending.canRetry) return current;
        return await sendPayment(current, {
          id: current.pending.dealId,
          event: current.pending.event,
          ...(current.pending.confirmed ? { confirmed: true } : {}),
        });
      }
      await vault.deleteItemAsync(paymentKey());
      attachment = undefined;
      const { pending, ...rest } = current;
      return rest;
    } finally {
      writing = false;
    }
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
        ((await vault.getItemAsync(pendingKey())) || (await pendingPayment()))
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
      if (writing) throw Error("Дождитесь завершения записи.");
      writing = true;
      try {
        if (
          state.shopId !== shopId ||
          state.db.member?.id !== memberId ||
          !token
        )
          throw Error("Войдите заново.");
        const last = await vault.getItemAsync(pendingKey());
        if ((await pendingPayment()) || (last && JSON.parse(last).url === url))
          throw Error("Сначала проверьте предыдущую запись.");
        if (command.type === "payment")
          return await sendPayment(state, command.data);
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
      } finally {
        writing = false;
      }
    },
    retryPayment: (id) => resolvePayment(id, true),
    discardPayment: (id) => resolvePayment(id, false),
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
