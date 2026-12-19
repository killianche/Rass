import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { makeServer } from "./api.mjs";
import { report } from "../mobile/src/workday.mjs";
import { summary } from "../mobile/src/store.mjs";
import { journal } from "../mobile/src/lifecycle.mjs";
const user = {
  phone: "+70000000019",
  password: randomUUID(),
  name: "Тест",
  owner: "Анна",
};
async function setup(t, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), "rass-"));
  let server;
  async function restart() {
    if (server) await new Promise((resolve) => server.close(resolve));
    server = makeServer({
      path: join(dir, "test.sqlite"),
      ...options,
      today: () => "2026-12-16",
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
  }
  await restart();
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    rmSync(dir, { recursive: true });
  });
  async function call(path, data, token, status = 200) {
    const response = await fetch(
      "http://127.0.0.1:" + server.address().port + "/v1/" + path,
      {
        method: data ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: data ? JSON.stringify(data) : undefined,
      },
    );
    const result = await response.json();
    assert.equal(response.status, status, result.error || path);
    return result;
  }
  return { restart, call, path: join(dir, "test.sqlite") };
}
const cmd = (version, type, data, id = randomUUID()) => ({
  version,
  type,
  data,
  id,
  day: "2026-12-16",
});
const client = { name: "Проверка", phone: "+70000000010" };
const item = {
  name: "Установка",
  service: true,
  unit: "услуга",
  variants: [["", 30000]],
};
const deal = {
  key: randomUUID(),
  clientId: 1,
  item: 1,
  variant: 0,
  qty: 1,
  months: 6,
  price: 30000,
  pct: 5,
  deposit: 6000,
};
test("Вход, восстановление, изоляция магазинов и отзыв сессий", async (t) => {
  const { call, restart } = await setup(t);
  await call("state", null, null, 401);
  const a = await call("register", user);
  assert(a.recovery && a.token);
  assert.equal(a.db.deals.length, 0);
  await call("register", user, null, 409);
  await call("login", { ...user, password: randomUUID() }, null, 401);
  const b = await call("register", { ...user, phone: "+70000000020" });
  await call("commands", cmd(0, "client", client), a.token);
  await restart();
  assert.equal((await call("state", null, b.token)).db.clients.length, 0);
  const other = await call("login", user);
  assert.deepEqual(other.db.clients[0].name, client.name);
  await call("commands", cmd(0, "deal", deal), b.token, 422);
  await call(
    "commands",
    cmd(1, "shop", { login: b.db.shop.login }),
    a.token,
    422,
  );
  await call(
    "phone",
    { phone: "+70000000021", password: randomUUID() },
    a.token,
    401,
  );
  await call(
    "phone",
    { phone: "+70000000021", password: user.password },
    a.token,
  );
  await call("state", null, other.token, 401);
  const input = {
    phone: "+70000000021",
    recovery: a.recovery,
    password: randomUUID(),
  };
  const restored = await call("recover", input);
  await call("recover", input, null, 401);
  await call("state", null, a.token, 401);
  await call("logout", {}, restored.token);
  await call("state", null, restored.token, 401);
});
test("Все операции с пересчётом на сервере, повторы и одновременная запись", async (t) => {
  const { call } = await setup(t);
  const a = await call("register", user),
    b = await call("login", user);
  let v = 0;
  async function save(type, data) {
    return (await call("commands", cmd(v++, type, data), a.token)).db;
  }
  await save("client", client);
  await save("item", item);
  await save("shop", { name: "Магазин" });
  await save("plan", {
    plan: { name: "Шесть", months: 6, pct: 5, deposit: 20 },
    main: true,
  });
  await save("primary", { id: "short" });
  await save("deal", deal);
  let db = await save("deal", { ...deal, key: randomUUID() });
  assert.equal(db.deals[0].total, 31200);
  const payment = {
    id: 125,
    event: {
      key: randomUUID(),
      value: 2000,
      date: "2026-12-16",
      method: "Карта",
    },
  };
  const req = cmd(v, "payment", payment);
  await call(
    "commands",
    cmd(v, "payment", {
      ...payment,
      event: { ...payment.event, value: 50000 },
    }),
    a.token,
    422,
  );
  await call(
    "commands",
    cmd(v, "payment", {
      ...payment,
      event: { ...payment.event, actor: "Другой" },
    }),
    a.token,
    422,
  );
  await call("commands", { ...req, day: "2026-12-15" }, a.token, 409);
  await call("commands", req, a.token);
  v++;
  const again = await call("commands", req, b.token);
  assert.equal(again.version, v);
  assert.equal(summary(again.db.deals[1]).rest, 23200);
  await call(
    "commands",
    { ...req, data: { ...payment, id: 126 } },
    a.token,
    409,
  );
  await call("commands", cmd(v - 1, "client", client), b.token, 409);
  const r = await call("status/" + req.id, null, a.token);
  assert(r.applied);
  const agreed = { confirmed: true, reason: "Тест" };
  await save("revise", {
    id: 125,
    input: { ...agreed, mode: "count", value: 4, date: "2027-02-16" },
  });
  db = await save("transfer", {
    id: 125,
    input: { ...agreed, key: payment.event.key, target: 126 },
  });
  assert.equal(report(db).received, 14000);
  await save("conversation", {
    id: 126,
    input: {
      key: randomUUID(),
      kind: "Перезвонить",
      date: "2026-12-17",
      time: "10:00",
    },
  });
  await save("finish", { id: 126 });
  db = await save("close", { id: 125, input: { ...agreed, kind: "return" } });
  assert.equal(report(db).received, 8000);
  assert(journal(db).length > 5);
  assert.deepEqual((await call("state", null, b.token)).db, db);
});
test("Совпадающие номера договоров разных магазинов, гонка двух устройств и приватность фото", async (t) => {
  const { call } = await setup(t);
  const a = await call("register", user),
    b = await call("login", user),
    c = await call("register", { ...user, phone: "+70000000033" });
  const photo =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAOj7ZL8AAAAASUVORK5CYII=";
  const { profile } = await import("../mobile/src/store.mjs");
  let db;
  for (const account of [a, c]) {
    await call("commands", cmd(0, "client", client), account.token);
    await call(
      "commands",
      cmd(1, "item", account === a ? { ...item, photo } : item),
      account.token,
    );
    db = (await call("commands", cmd(2, "deal", deal), account.token)).db;
  }
  const pic = (await call("state", null, b.token)).db.items[0].photo;
  assert.match(pic, /^media:/);
  await call("images/" + pic.slice(6), null, c.token, 404);
  await call("commands", cmd(3, "item", { ...item, photo: pic }), c.token, 422);
  assert.equal(profile(db, client.name, 1).count, 1);
  const attempts = [a, b].map(async (who) => {
    try {
      await call(
        "commands",
        cmd(3, "payment", {
          id: 125,
          event: { date: "2026-12-16", key: randomUUID(), value: 5000 },
        }),
        who.token,
      );
      return 200;
    } catch (e) {
      if (e.actual === 409) return 409;
      throw e;
    }
  });
  assert.deepEqual((await Promise.all(attempts)).sort(), [200, 409]);
  assert.equal(
    (await call("state", null, c.token)).db.deals[0].events.length,
    0,
  );
  assert.equal(
    (await call("state", null, b.token)).db.deals[0].events.length,
    1,
  );
});

test("Сотрудники • защита прав, отзыв сеансов, восстановление и сохранение автора", async (t) => {
  const { call } = await setup(t);
  const owner = await call("register", user);
  let v = 0;
  const change = async (type, data, token = owner.token) =>
    call("commands", cmd(v++, type, data), token);
  await change("client", client);
  await change("item", item);
  await change("deal", deal);
  const login = "maria.sever",
    password = randomUUID(),
    name = "Мария";
  const member = { name, login, password, rights: ["payments"] };
  const added = await change("staff", member);
  const id = added.db.staff[0].id;
  assert(!added.invitation && !JSON.stringify(added).includes(password));
  await call(
    "commands",
    cmd(v, "staff", { ...member, login: "MARIA.SEVER" }),
    owner.token,
    422,
  );
  await call("commands", cmd(v, "staff", { id, rights: [] }), owner.token, 422);
  await call(
    "commands",
    cmd(v, "staff", { ...member, login: "invalid name" }),
    owner.token,
    422,
  );
  const worker = await call("employee", { login: "MARIA.Sever", password });
  await call("employee", { login, password: randomUUID() }, null, 401);
  assert.equal(worker.db.staff, undefined);
  assert.equal(worker.db.deals.length, 0);
  assert(!worker.db.reports);
  const allowed = await call("lookup/125", null, worker.token);
  assert.equal(allowed.rest, 25200);
  const event = { key: randomUUID(), date: "2026-12-16", value: 1000 };
  const receipt = await change("payment", { id: 125, event }, worker.token);
  assert.equal(receipt.db.deals.length, 0);
  for (const [type, data] of [
    ["staff", member],
    ["shop", { name: "X" }],
    ["client", client],
    ["item", item],
    ["deal", deal],
    ["close", {}],
    ["revise", {}],
    ["transfer", {}],
    [
      "payment",
      {
        id: 125,
        event: {
          ...event,
          key: randomUUID(),
          replaces: event.key,
          reason: "Тест",
        },
      },
    ],
  ])
    await call("commands", cmd(v, type, data), worker.token, 403);
  await call("phone", { phone: user.phone, password }, worker.token, 403);
  await change("staff", { id, rights: ["sales", "reports"] });
  await call("state", null, worker.token, 401);
  const sale = await call("employee", { login, password });
  assert(sale.db.reports);
  assert.equal(sale.db.clients.length, 1);
  await call("lookup/125", null, sale.token, 403);
  await call(
    "commands",
    cmd(v, "deal", { ...deal, key: randomUUID(), price: 1000 }),
    sale.token,
    403,
  );
  await change("deal", { ...deal, key: randomUUID() }, sale.token);
  await change("staff", { id, closed: true });
  await call("state", null, sale.token, 401);
  await call("employee", { login, password }, null, 401);
  const reopened = await change("staff", {
    id,
    rights: ["clients", "catalog"],
  });
  assert.equal(reopened.db.staff.length, 1);
  assert.equal(reopened.db.deals[0].actor, name);
  assert.equal(reopened.db.deals[1].events[0].actor, name);
  const again = await call("employee", { login, password });
  await change("client", { ...client, phone: "+70000000049" }, again.token);
  await change("item", item, again.token);
  assert.equal(again.db.deals.length, 0);
  assert(!again.db.shop.login);
});
test("СМС • после проверки пароля, однократный код и ограничение попыток", async (t) => {
  let sms;
  const options = {
    sendCode: async (phone, code) => {
      sms = { phone, code };
    },
  };
  const config = {};
  const { call, restart } = await setup(t, config);
  await call("register", user);
  Object.assign(config, options);
  await restart();
  await call("login", { ...user, password: randomUUID() }, null, 401);
  assert.equal(sms, undefined);
  const reply = await call("login", user);
  assert(reply.smsRequired && !reply.token);
  assert.match(sms.code, /^\d{6}$/);
  assert.equal(sms.phone, user.phone.slice(1));
  const input = { ...user, smsCode: sms.code };
  await call("login", { ...user, smsCode: "wrong" }, null, 401);
  assert((await call("login", input)).token);
  await call("login", input, null, 401);
});

test("Глобальные логины • разные магазины, проверка входа, отзыв после смены пароля и закрытия", async (t) => {
  const { call, restart } = await setup(t);
  const a = await call("register", user),
    b = await call("register", { ...user, name: "Юг", phone: "+70000000037" });
  const login = "test.north",
    password = randomUUID(),
    fresh = randomUUID();
  const first = { login, name: "Тест", password, rights: ["clients"] };
  for (const invalid of ["a", "test+test", "а", "x".repeat(33)])
    await call(
      "commands",
      cmd(0, "staff", { ...first, login: invalid }),
      a.token,
      422,
    );
  await call(
    "commands",
    cmd(0, "staff", { ...first, password: "short" }),
    a.token,
    422,
  );
  const command = cmd(0, "staff", first);
  const saved = await call("commands", command, a.token);
  assert.equal((await call("commands", command, a.token)).version, 1);
  assert.equal(saved.db.staff[0].login, login);
  await call(
    "commands",
    cmd(0, "staff", { ...first, login: " TEST.NORTH " }),
    b.token,
    422,
  );
  await call(
    "commands",
    cmd(0, "staff", { ...first, login: "test.south" }),
    b.token,
  );
  const credentials = { login, password };
  const trial = await call("employee-check", credentials, a.token);
  assert(!trial.token && !trial.db && trial.member.name === first.name);
  await call("employee-check", credentials, b.token, 401);
  const worker = await call("employee", credentials);
  const other = await call("employee", { login: "test.south", password });
  assert.equal(other.shopId, b.shopId);
  assert.equal(worker.shopId, a.shopId);
  const reset = cmd(1, "staff", { id: 1, password: fresh });
  await call("commands", reset, worker.token, 403);
  const result = await call("commands", reset, a.token);
  assert.equal(result.db.staff[0].login, login);
  assert.deepEqual(result.db.staff[0].rights, first.rights);
  assert(!JSON.stringify(result).includes(fresh));
  await call("state", null, worker.token, 401);
  await call("employee", credentials, null, 401);
  await restart();
  const updated = await call("employee", { login, password: fresh });
  await call("commands", cmd(2, "staff", { id: 1, closed: true }), a.token);
  await call("state", null, updated.token, 401);
  await call("commands", cmd(1, "staff", first), b.token, 422);
  await call(
    "commands",
    cmd(3, "staff", { id: 1, rights: ["reports"] }),
    a.token,
  );
  assert((await call("employee", { login, password: fresh })).db.reports);
  assert.equal((await call("state", null, other.token)).shopId, b.shopId);
});
test("Владелец • подтверждение телефона, создание только по названию и повторный вход", async (t) => {
  const phone = user.phone;
  let delivered;
  const { call, restart } = await setup(t, {
    sendCode: async (p, code) => {
      delivered = code;
    },
  });
  const request = await call("owner-code", { phone });
  assert.match(delivered, /^\d{4}$/);
  assert(!request.code && !request.token);
  await call("owner-code", { phone }, null, 429);
  const proof = { phone, challenge: request.challenge, code: delivered };
  await call(
    "owner-verify",
    { ...proof, code: delivered === "0000" ? "9999" : "0000" },
    null,
    401,
  );
  await call("owner-verify", { ...proof, phone: "+70000000033" }, null, 401);
  const first = await call("owner-verify", proof);
  assert(first.registration && !first.token);
  await call("owner-verify", proof, null, 401);
  const data = { phone, name: "Север", registration: first.registration };
  await call("owner-create", { ...data, name: "  " }, null, 422);
  await call("owner-create", { ...data, phone: "+70000000020" }, null, 401);
  const shop = await call("owner-create", data);
  assert.equal(shop.db.shop.name, "Север");
  assert(shop.token);
  assert.deepEqual(shop.db.deals, []);
  await call("owner-create", data, null, 401);
  await call("logout", {}, shop.token);
  await restart();
  const again = await call("owner-code", { phone });
  const known = await call("owner-verify", {
    phone,
    challenge: again.challenge,
    code: delivered,
  });
  assert.equal(known.shopId, shop.shopId);
  assert(known.token);
  assert(!known.registration);
});
test("Владелец • без отправителя код не выдается, после пяти ошибок проверка закрыта", async (t) => {
  const phone = user.phone;
  const plain = await setup(t);
  await plain.call("owner-code", { phone }, null, 503);
  let code;
  const { call } = await setup(t, {
    sendCode: async (p, v) => {
      code = v;
    },
  });
  const { challenge } = await call("owner-code", { phone });
  for (let i = 0; i < 5; i++)
    await call("owner-verify", { phone, challenge, code: "xxxx" }, null, 401);
  await call("owner-verify", { phone, challenge, code }, null, 401);
});

test("Рабочее место • личные продажи по идентификатору, изменение прав без потери активного сеанса", async (t) => {
  const { call } = await setup(t);
  const owner = await call("register", user);
  let v = 0;
  const change = (type, data, token = owner.token) =>
    call("commands", cmd(v++, type, data), token);
  await change("client", { ...client, note: "Конфиденциально" });
  await change("item", item);
  await change("deal", deal);
  const a = {
    name: user.owner,
    login: "staff.new",
    password: randomUUID(),
    rights: ["sales", "payments", "catalog", "reports"],
  };
  await change("staff", a);
  const w = await call("employee", { ...a, liveRights: true });
  assert.deepEqual(w.db.sales, []);
  assert.equal(w.db.queue.length, 1);
  assert(!JSON.stringify(w.db).includes("Конфиденциально"));
  const own = await change("deal", { ...deal, key: randomUUID() }, w.token);
  assert.equal(own.db.sales.length, 1);
  assert.equal(own.db.reports.open, 2);
  assert.equal(own.db.reports.today, 12000);
  await change("staff", { id: 1, rights: ["payments"] });
  const after = await call("state", null, w.token);
  assert(!after.db.sales && !after.db.reports);
  assert.equal(after.db.queue.length, 2);
  const payment = {
    id: 125,
    event: {
      key: randomUUID(),
      date: "2026-12-16",
      value: 2000,
      memo: "Личная заметка",
    },
  };
  const result = await change("payment", payment, w.token);
  assert(!JSON.stringify(result).includes("Личная заметка"));
  await change("staff", { id: 1, rights: ["clients"] });
  await call(
    "commands",
    cmd(v, "payment", {
      ...payment,
      event: { ...payment.event, key: randomUUID() },
    }),
    w.token,
    403,
  );
  const latest = await call("state", null, w.token);
  assert(!latest.db.queue);
  assert.equal(latest.db.clients.length, 1);
  assert.equal(
    (await call("state", null, owner.token)).db.deals[1].events.length,
    1,
  );
  await change("staff", { id: 1, closed: true });
  const closed = await call("state", null, w.token, 401);
  assert.match(closed.error, /Доступ закрыт/);
});

test("Архив • долг, история, запрет продажи и дубликатов, восстановление и права", async (t) => {
  const { call, restart } = await setup(t);
  const owner = await call("register", user);
  let v = 0;
  const change = (type, data, status = 200, token = owner.token) =>
    call("commands", cmd(status === 200 ? v++ : v, type, data), token, status);
  await change("client", client);
  await change("item", item);
  const before = await change("deal", deal);
  const person = { kind: "client", id: 1 },
    product = { kind: "item", id: 1 };
  await change("archive", person, 422);
  await change("client", { name: "Второй", phone: "+70000000021" });
  await change("archive", { ...person, id: 2 });
  await change("client", { name: "Третий", phone: "80000000021" }, 422);
  await change("deal", { ...deal, key: randomUUID(), clientId: 2 }, 422);
  const entry = cmd(v++, "archive", product);
  const archived = await call("commands", entry, owner.token);
  assert.equal(archived.db.items[0].archivedAt, entry.day);
  assert.deepEqual(archived.db.deals, before.db.deals);
  assert.equal((await call("commands", entry, owner.token)).version, v);
  await change("item", { ...item, id: 1 }, 422);
  await change("deal", { ...deal, key: randomUUID() }, 422);
  await change("restore", { kind: "other", id: 1 }, 422);
  const a = {
    name: "Пример",
    login: "staff.arch",
    password: randomUUID(),
    rights: ["sales", "clients", "catalog"],
  };
  await change("staff", a);
  const staff = await call("employee", a);
  assert.equal(staff.db.items.length, 0);
  assert.equal(staff.db.clients.length, 1);
  await change("restore", product, 403, staff.token);
  await restart();
  const back = await change("restore", product);
  assert.deepEqual(back.db.items, before.db.items);
  assert.deepEqual(back.db.deals, before.db.deals);
  await change("restore", { ...person, id: 2 });
  const ready = await change("deal", {
    ...deal,
    key: randomUUID(),
    clientId: 2,
  });
  assert.equal(ready.db.deals.length, 2);
});
test("04 • черновик владельца сохраняется на сервере и только один раз становится продажей", async (t) => {
  const { call, restart } = await setup(t),
    { token } = await call("register", user);
  const login = "draft.test",
    password = randomUUID();
  await call("commands", cmd(0, "client", client), token);
  await call("commands", cmd(1, "item", item), token);
  await call(
    "commands",
    cmd(2, "staff", {
      name: "Тест",
      login,
      password,
      rights: ["sales", "catalog"],
    }),
    token,
  );
  const data = {
    ...deal,
    rows: Array.from({ length: 6 }, (_, i) => ({
      date: "2027-0" + (i + 1) + "-15",
      value: 4200,
    })),
  };
  const write = cmd(3, "draft", data);
  await call("commands", write, token);
  await restart();
  const state = await call("commands", write, token);
  assert.equal(state.db.drafts.length, 1);
  assert.equal(state.db.deals.length, 0);
  const worker = await call("employee", { login, password });
  assert.equal(worker.db.drafts, undefined);
  const sale = { ...data, draftKey: data.key };
  for (const [type, args] of [
    ["draft", data],
    ["dropDraft", { key: data.key }],
    ["deal", sale],
  ])
    await call("commands", cmd(4, type, args), worker.token, 403);
  await call("commands", cmd(4, "deal", { ...sale, qty: 2 }), token, 422);
  await call(
    "commands",
    cmd(4, "draft", { ...data, deposit: 2500 }),
    token,
    422,
  );
  const complete = cmd(4, "deal", sale);
  await call("commands", complete, token);
  const final = await call("commands", complete, token);
  assert.equal(final.db.drafts.length, 0);
  assert.equal(final.db.deals.length, 1);
  assert.equal(summary(final.db.deals[0]).rest, 25200);
});
test("05 • повтор ключа, два кассира, отзыв доступа и похожая сумма", async (t) => {
  const { call } = await setup(t);
  const owner = await call("register", user);
  let version = 0;
  const put = (type, data, token = owner.token) =>
    call("commands", cmd(version++, type, data), token);
  await put("client", client);
  await put("item", item);
  await put("deal", { ...deal, price: 10000, deposit: 0, pct: 0 });
  const cashiers = [];
  for (const login of ["cash.one", "cash.two"]) {
    const password = randomUUID();
    await put("staff", { name: login, login, password, rights: ["payments"] });
    cashiers.push(
      (await call("employee", { login, password, liveRights: true })).token,
    );
  }
  const payment = (value, method = "Карта") => ({
    id: 125,
    event: { date: "2026-12-16", value, key: randomUUID(), method },
  });
  const first = cmd(version, "payment", payment(7000)),
    second = cmd(version, "payment", payment(7000));
  const results = await Promise.all(
    [first, second].map(async (c, i) => {
      try {
        return await call("commands", c, cashiers[i]);
      } catch (e) {
        if (e.actual === 409) return null;
        throw e;
      }
    }),
  );
  assert.equal(results.filter(Boolean).length, 1);
  const i = results[0] ? 0 : 1,
    winner = [first, second][i],
    operator = cashiers[i],
    other = cashiers[1 - i];
  version++;
  const ret = await call("commands", winner, operator);
  assert.equal(ret.version, version);
  assert.equal((await call("lookup/125", null, other)).rest, 3000);
  await call("commands", winner, other, 409);
  await call("status/" + winner.id, null, other, 403);
  await call("commands", cmd(version, "payment", winner.data), other, 409);
  await call("commands", cmd(version, "payment", payment(7000)), operator, 422);
  const paid = await put("payment", payment(500), operator);
  assert.equal(paid.db.queue[0].events[0].method, "Карта");
  const duplicate = payment(500);
  await call("commands", cmd(version, "payment", duplicate), other, 422);
  await put("payment", { ...duplicate, confirmed: true }, other);
  await put("payment", payment(500, "Наличные"), operator);
  const end = await put("staff", { id: i + 1, rights: ["sales"] });
  assert.equal(summary(end.db.deals[0]).rest, 1500);
  await call("commands", winner, operator, 403);
  await call("status/" + winner.id, null, operator, 403);
});
test("05 • перенос откатывается после сбоя базы, после восстановления повтор не создаёт доход", async (t) => {
  const { call, restart, path } = await setup(t);
  const { token } = await call("register", user);
  const send = (v, type, data) => call("commands", cmd(v, type, data), token);
  await send(0, "client", client);
  await send(1, "item", item);
  await send(2, "deal", { ...deal, price: 20000, pct: 0, deposit: 0 });
  await send(3, "deal", {
    ...deal,
    key: randomUUID(),
    price: 28000,
    pct: 0,
    deposit: 0,
  });
  const event = {
    key: randomUUID(),
    value: 5000,
    date: "2026-12-16",
    method: "Наличные",
  };
  const before = await send(4, "payment", { id: 125, event });
  const move = cmd(5, "transfer", {
    id: 125,
    input: {
      key: event.key,
      target: 126,
      reason: "Ошибка выбора",
      confirmed: true,
    },
  });
  const { DatabaseSync, backup } = await import("node:sqlite");
  const sql = new DatabaseSync(path);
  try {
    sql.exec(
      "CREATE TRIGGER test_abort BEFORE INSERT ON requests BEGIN SELECT RAISE(ABORT,'test rollback'); END;",
    );
    await call("commands", move, token, 500);
    sql.exec("DROP TRIGGER test_abort");
    await restart();
    assert.deepEqual((await call("state", null, token)).db, before.db);
    const result = await call("commands", move, token);
    const copy = path + ".backup";
    await backup(sql, copy);
    const mirror = new DatabaseSync(copy, { readOnly: true });
    try {
      assert.equal(
        mirror.prepare("PRAGMA quick_check").get().quick_check,
        "ok",
      );
      assert.deepEqual(
        JSON.parse(mirror.prepare("SELECT state FROM shops").get().state),
        result.db,
      );
      assert.equal(
        mirror
          .prepare("SELECT COUNT(*) n FROM requests WHERE id=?")
          .get(move.id).n,
        1,
      );
    } finally {
      mirror.close();
    }
    await restart();
    const repeated = await call("commands", move, token);
    assert.deepEqual(result.db, repeated.db);
    assert.deepEqual(
      result.db.deals.map((d) => summary(d).rest),
      [23000, 20000],
    );
    assert.equal(report(result.db).received, 5000);
  } finally {
    sql.close();
  }
});
test("05.03 • сервер заново рассчитывает цену, проверяет магазин и отключение способа", async (t) => {
  const { call } = await setup(t);
  const { token } = await call("register", user);
  const run = (v, type, x, status) =>
    call("commands", cmd(v, type, x), token, status);
  await run(0, "client", client);
  await run(1, "item", item);
  await run(2, "pricing", { enabled: [] }, 422);
  await run(2, "pricing", { enabled: ["base", "fixed"] });
  await run(3, "deal", deal, 422);
  await run(3, "deal", { ...deal, pricing: "fixed", fixed: 36000 }, 422);
  const accepted = await run(3, "deal", { ...deal, pricing: "base" });
  assert.equal(accepted.db.deals[0].total, 31500);
  const newState = await run(4, "pricing", { enabled: ["balance"] });
  assert.equal(newState.db.deals[0].total, 31500);
  await run(5, "deal", { ...deal, key: randomUUID(), pricing: "base" }, 422);
});
test("05.03 • отдельное право на свой взнос, изоляция, отзыв, повтор, сохранение заметки", async (t) => {
  const { call } = await setup(t);
  const { token } = await call("register", user);
  let v = 0;
  const post = async (type, x, as = token, code = 200) => {
    const r = await call("commands", cmd(v, type, x), as, code);
    if (code === 200) v++;
    return r;
  };
  await post("client", client);
  await post("item", item);
  await post("deal", deal);
  const access = ["payments", "correctOwn"];
  const login = {
    name: "Одинаковое имя",
    login: "teller.one",
    password: randomUUID(),
    rights: access,
  };
  await post("staff", { ...login, rights: ["correctOwn"] }, token, 422);
  await post("staff", login);
  await post("staff", { ...login, login: "teller.two" });
  const a = await call("employee", { ...login, liveRights: true }),
    b = await call("employee", {
      ...login,
      login: "teller.two",
      liveRights: true,
    });
  const e = {
    key: randomUUID(),
    value: 5000,
    date: "2026-12-16",
    method: "Наличные",
    memo: "Не удалять",
  };
  const saved = await post("payment", { id: 125, event: e }, a.token);
  assert.equal(saved.db.queue[0].events[0].key, e.key);
  assert(saved.db.queue[0].events[0].editableUntil > Date.now());
  assert.equal(saved.db.queue[0].events[0].dayTotal, undefined);
  const other = await call("state", null, b.token);
  assert(!JSON.stringify(other).includes(e.key));
  const fix = {
    id: 125,
    event: {
      key: randomUUID(),
      value: 3000,
      date: e.date,
      method: "Карта",
      reason: "Квитанция",
      replaces: e.key,
    },
  };
  await post("payment", fix, b.token, 403);
  for (const change of [
    { value: 0 },
    { date: "2026-12-15" },
    { memo: "Новое" },
    { reason: "" },
    { replaces: "deposit" },
  ]) {
    await post(
      "payment",
      { id: 125, event: { ...fix.event, ...change } },
      a.token,
      403,
    );
  }
  const command = cmd(v, "payment", fix);
  await call("commands", command, a.token);
  v++;
  await call("commands", command, a.token);
  const state = await call("state", null, token);
  const result = state.db.deals[0].events[0];
  assert.equal(result.memo, e.memo);
  assert.equal(result.previous.value, 5000);
  assert.equal(result.method, "Карта");
  assert.equal(summary(state.db.deals[0]).rest, 22200);
  await post("staff", { id: 1, rights: ["payments"] });
  await post(
    "payment",
    {
      id: 125,
      event: { ...fix.event, key: randomUUID(), replaces: result.key },
    },
    a.token,
    403,
  );
  assert.equal((await call("state", null, token)).version, v);
});
test("04 • запрет подмены цены, отложенная выдача и повтор закрытия после перезапуска", async (t) => {
  const { call, restart } = await setup(t),
    { token } = await call("register", { ...user, timeZone: "Asia/Omsk" });
  let v = 0;
  const post = async (type, data, status = 200, as = token) => {
    const state = await call("commands", cmd(v, type, data), as, status);
    if (status === 200) v++;
    return state;
  };
  await post("client", client);
  await post("item", item);
  await post("pricing", { enabled: ["fixed"] });
  const payload = {
    ...deal,
    pricing: "fixed",
    pct: 0,
    fixed: 26000,
    depositMethod: "Наличные",
  };
  await post("deal", { ...payload, expectedPrice: 12000 }, 422);
  const sale = await post("deal", { ...payload, expectedPrice: 30000 });
  assert.equal(sale.db.shop.timeZone, "Europe/Moscow");
  assert.equal(sale.db.deals[0].total, 26000);
  const login = {
    login: "seller.04",
    password: randomUUID(),
    name: "Тест",
    rights: ["payments"],
  };
  await post("staff", login);
  const employee = await call("employee", { ...login, liveRights: true });
  const close = {
    id: 125,
    value: 6000,
    reason: "По соглашению",
    confirmed: true,
  };
  await post("settle", close, 403, employee.token);
  await post("refundRequest", {
    id: 125,
    input: { kind: "return", value: 6000, method: "Наличные", reason: "Отказ" },
  });
  await post("settle", close, 422);
  await post("cancelRefund", { id: 125, input: {} });
  await post("settle", { ...close, value: 5999 }, 422);
  const c = cmd(v, "settle", close);
  await call("commands", c, token);
  await restart();
  const result = await call("commands", c, token);
  assert.equal(result.version, v + 1);
  assert.equal(summary(result.db.deals[0]).rest, 0);
  assert.equal(result.db.deals[0].events.length, 0);
  assert.equal(report(result.db).gross, 6000);
  assert.equal(report(result.db).adjustment, -20000);
});

test("Один договор с несколькими позициями • проверка каждой цены, прав, повтора и истории", async (t) => {
  const { call, restart } = await setup(t);
  const { token } = await call("register", user);
  const send = (v, type, data, status = 200, as = token) =>
    call("commands", cmd(v, type, data), as, status);
  await send(0, "client", client);
  await send(1, "item", item);
  await send(2, "item", {
    name: "Полка",
    unit: "шт.",
    service: false,
    variants: [["Дуб", 5000]],
  });
  const login = {
    login: "seller.cart",
    password: randomUUID(),
    name: "Продавец",
    rights: ["sales"],
  };
  await send(3, "staff", login);
  const employee = await call("employee", { ...login, liveRights: true });
  const a = {
    item: 1,
    variant: 0,
    qty: 1,
    expectedPrice: 30000,
    price: 30000,
    product: "Установка",
    unit: "услуга",
    option: "",
  };
  const b = {
    item: 2,
    variant: 0,
    qty: 2,
    expectedPrice: 5000,
    price: 10000,
    product: "Полка",
    unit: "шт.",
    option: "Дуб",
  };
  const data = {
    key: randomUUID(),
    clientId: 1,
    months: 6,
    pct: 15,
    deposit: 8000,
    price: 40000,
    lines: [a, b],
  };
  const negotiated = {
    ...data,
    lines: [
      { ...a, price: 31000 },
      { ...b, price: 9000 },
    ],
  };
  await send(4, "deal", negotiated, 403, employee.token);
  for (const patch of [
    { price: 39999 },
    { lines: [a, { ...b, expectedPrice: 4999 }] },
    { lines: [a, { ...b, option: "Ясень" }] },
    { lines: [a, { ...b, qty: 1.25 }] },
    { lines: [a, { ...b, actor: "x" }] },
    { lines: [a, a], price: 60000 },
    { item: 1, qty: 1, variant: 0 },
    { lines: [] },
  ]) {
    await send(4, "deal", { ...data, ...patch }, 422);
  }
  const order = cmd(4, "deal", data);
  await call("commands", order, employee.token);
  await restart();
  await call("commands", order, employee.token);
  await send(5, "deal", data, 409);
  const state = await send(5, "item", {
    id: 2,
    name: "Шкаф",
    unit: "шт.",
    service: false,
    variants: [["Дуб", 6000]],
  });
  assert.equal(state.db.deals.length, 1);
  const [sold] = state.db.deals;
  assert.equal(sold.total, 44800);
  assert.deepEqual(sold.parts, Array(6).fill(6133).with(5, 6135));
  assert.equal(sold.lines[1].product, "Полка");
  assert.equal(sold.lines[1].price, 10000);
  assert.equal(sold.lines[1].qty, 2);
  assert.equal(summary(sold).rest, 36800);
});

test("Склад • последняя единица, сверка прав и повтор после перезапуска", async (t) => {
  const { call, restart } = await setup(t);
  const { token } = await call("register", user);
  const send = (v, type, data, status = 200, as = token) =>
    call("commands", cmd(v, type, data), as, status);
  await send(0, "client", client);
  const login = {
    login: "manager.stock",
    password: randomUUID(),
    name: "Сотрудник",
    rights: ["sales"],
  };
  await send(1, "staff", login);
  const staff = await call("employee", { ...login, liveRights: true });
  const goods = {
    name: "Монитор",
    service: false,
    unit: "шт.",
    variants: [["", 30000]],
    market: {
      category: "Мониторы",
      fields: [],
      rows: [{ stock: 1, sku: "MON" }],
    },
  };
  await send(2, "item", goods, 403, staff.token);
  const { db } = await send(2, "item", goods);
  const row = db.items[0].market.rows[0];
  const order = {
    ...deal,
    key: randomUUID(),
    expectedPrice: 30000,
    revision: 1,
    variantId: row.id,
    sku: row.sku,
  };
  await send(3, "deal", { ...order, qty: 2, price: 60000 }, 422);
  await send(3, "deal", { ...order, variantId: "fake" }, 422);
  await send(3, "deal", { ...order, revision: undefined }, 422);
  const c = cmd(3, "deal", order);
  const res = await Promise.allSettled([
    call("commands", c, staff.token),
    send(3, "deal", { ...order, key: randomUUID() }),
  ]);
  assert.equal(res.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(res.find((r) => r.status === "rejected").reason.actual, 409);
  await restart();
  const first = await call("state", null, token);
  assert.equal(first.db.deals.length, 1);
  assert.equal(first.db.items[0].market.rows[0].stock, 0);
  if (res[0].status === "fulfilled") await call("commands", c, staff.token);
  await send(4, "deal", { ...order, key: randomUUID(), revision: 2 }, 422);
  const closed = await send(4, "close", {
    id: first.db.deals[0].id,
    input: {
      kind: "return",
      confirmed: true,
      reason: "Возврат",
      method: "Карта",
    },
  });
  assert.equal(closed.db.items[0].market.rows[0].stock, 1);
  assert.equal(closed.db.stockLog.filter((x) => x.dealId).length, 2);
});

test("Массовые действия • магазин, право, повтор, запрет новой продажи", async (t) => {
  const { call } = await setup(t);
  const { token, shopId } = await call("register", user);
  const send = (v, type, data, status = 200, as = token) =>
    call("commands", cmd(v, type, data), as, status);
  await send(0, "client", client);
  const login = {
    login: "manager.bulk",
    password: randomUUID(),
    name: "Сотрудник",
    rights: ["sales"],
  };
  await send(1, "staff", login);
  const staff = await call("employee", { ...login, liveRights: true });
  await send(2, "item", item);
  const change = {
    shopId,
    operation: "disable",
    rows: [{ id: 1, version: 0, revision: 0 }],
  };
  await send(3, "bulk", change, 403, staff.token);
  await send(3, "bulk", { ...change, shopId: "wrong" }, 403);
  const c = cmd(3, "bulk", change);
  const result = await call("commands", c, token);
  assert.equal(result.db.items[0].visibility, "disabled");
  assert.equal((await call("commands", c, token)).db.catalogLog.length, 1);
  await send(4, "deal", deal, 422);
  await send(4, "bulk", { ...change, operation: "enable" }, 422);
});

test("Магазин • город и WhatsApp сохраняются отдельно от номера входа", async (t) => {
  const { call, restart } = await setup(t);
  const { token, db } = await call("register", user);
  for (const data of [
    { whatsapp: "123" },
    { city: "123" },
    { timeZone: "Asia/Omsk" },
  ])
    await call("commands", cmd(0, "shop", data), token, 422);
  const c = cmd(0, "shop", {
    city: "  Грозный  ",
    whatsapp: "+7 000 000 00 75",
  });
  await call("commands", c, token);
  await restart();
  await call("commands", c, token);
  const saved = await call("state", null, token);
  assert.equal(saved.version, 1);
  assert.equal(saved.db.shop.city, "Грозный");
  assert.equal(saved.db.shop.whatsapp, "+7 000 000 00 75");
  assert.equal(saved.db.shop.login, db.shop.login);
  assert.equal(saved.db.shop.phone, db.shop.phone);
  const other = await call("register", { ...user, phone: "+70000000058" });
  assert.ok(!other.db.shop.city && !other.db.shop.whatsapp);
});
