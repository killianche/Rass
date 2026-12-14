import test from "node:test";
import assert from "node:assert/strict";
import { app, balance } from "./api.mjs";
import { once } from "node:events";
test("График на конец месяца, частичная оплата и закрытие", () => {
  const p = { total: 1000, first: "2028-01-31", months: 3 };
  assert.deepEqual(balance(p, 330, "2028-03-01"), {
    next: "2028-01-31",
    due: 3,
    remaining: 670,
    late: 336,
  });
  assert.equal(balance(p, 333).next, "2028-02-29");
  assert.equal(balance(p, 666).next, "2028-03-31");
  assert.equal(balance(p, 1000).next, null);
});
test("Два магазина, сотрудник, единый профиль и платежи", async (t) => {
  const { server, db, remind } = app(":memory:", false, "x".repeat(32));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    db.close();
  });
  async function api(key, op, args = {}) {
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api",
      {
        method: "POST",
        headers: { Authorization: "Bearer " + key },
        body: JSON.stringify({ op, ...args }),
      },
    );
    const x = await r.json();
    if (x.error) throw Error(x.error);
    return x;
  }
  async function user(login) {
    const { key } = await api("", "register", {
      login,
      password: "x".repeat(16),
      name: login,
    });
    return (op, args) => api(key, op, args);
  }
  const a = await user("owner1"),
    b = await user("owner2"),
    c = await user("customer"),
    e = await user("employee");
  const { id: shop } = await a("createShop", { name: "Первый" }),
    { id: second } = await b("createShop", { name: "Второй" });
  const passport = "0000 123456";
  await assert.rejects(a("lookup", { shop, passport }), /не проверен/);
  db.exec("UPDATE shops SET verified=1");
  assert.equal((await a("lookup", { shop, passport })).found, false);
  const { id: client } = await a("add", {
    shop,
    passport,
    name: "Пример",
    phone: "+70000000000",
  });
  assert.notEqual(
    db.prepare("SELECT passport FROM persons").get().passport,
    "0000123456",
  );
  const first = new Date(Date.now() + 10800000).toISOString().slice(0, 10);
  const args = { shop, client, request: "test", total: 3000, months: 3, first };
  await a("plan", args);
  await a("plan", args);
  const inv = await a("invite", { shop, client });
  await c("join", inv);
  await assert.rejects(e("join", inv));
  const x = await b("lookup", { shop: second, passport: "0000123456" });
  assert.equal(x.plans[0].remaining, 3000);
  const { id: other } = await b("add", { shop: second, passport, found: true });
  await b("plan", { ...args, shop: second, client: other });
  assert.equal((await c("state")).plans.length, 2);
  await assert.rejects(b("detail", { shop: second, client }));
  await assert.rejects(b("invite", { shop: second, client: other }));
  const payment = {
    shop,
    client,
    plan: x.plans[0].id,
    value: 600,
    request: "request-1",
  };
  await assert.rejects(b("pay", { ...payment, shop: second, client: other }));
  await e("join", await a("staff", { shop, role: "read" }));
  await assert.rejects(e("pay", payment));
  await assert.rejects(e("lookup", { shop, passport }));
  const { u } = await e("state");
  await a("remove", { shop, id: u.id });
  await assert.rejects(e("list", { shop }));
  await e("join", await a("staff", { shop, role: "edit" }));
  await Promise.all([e("pay", payment), e("pay", payment)]);
  const detail = await b("detail", { shop: second, client: other });
  assert.equal(detail.other[0].remaining, 2400);
  assert.equal(detail.other[0].payments[0].employee, undefined);
  await assert.rejects(a("pay", { ...payment, value: 2500 }));
  remind();
  remind();
  assert.equal(
    (await c("state")).notices.filter((n) => n.body.includes("Сегодня")).length,
    2,
  );
  assert.ok(db.prepare("SELECT count(*) n FROM access_log").get().n >= 4);
});

test("Регистрация, старый пароль, предпросмотр и одноразовое приглашение", async (t) => {
  const { server, db } = app(":memory:", false, "x".repeat(32));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    db.close();
  });
  async function send(op, args = {}, key = "") {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api`,
      {
        method: "POST",
        headers: { Authorization: "Bearer " + key },
        body: JSON.stringify({ op, ...args }),
      },
    );
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    return result;
  }
  const account = {
    login: "tester",
    name: "Тест",
    password: "а".repeat(13) + "🌍",
  };
  await assert.rejects(send("register", account), /15/);
  account.password += " ";
  const { key } = await send("register", account);
  const mismatch = await send("login", {
    ...account,
    password: account.password.trim(),
  }).catch((e) => e.message);
  assert.equal(typeof mismatch, "string");
  await assert.rejects(
    send("login", { ...account, login: "unknown" }),
    (e) => e.message === mismatch,
  );
  await send("login", { ...account, login: " TESTER " });
  const { scryptSync } = await import("node:crypto");
  const legacy = "x".repeat(8);
  db.prepare("UPDATE users SET salt=?,password=? WHERE login=?").run(
    "salt",
    scryptSync(legacy, "salt", 64),
    account.login,
  );
  await send("login", { login: account.login, password: legacy });
  const { id: shop } = await send("createShop", { name: "Тест" }, key);
  const code = await send("staff", { shop, role: "read" }, key);
  const { key: other } = await send("register", {
    ...account,
    login: "worker",
  });
  assert.equal((await send("preview", code, other)).role, "read");
  assert.equal((await send("state", {}, other)).shops.length, 0);
  assert.equal((await send("join", code, other)).shop, shop);
  await assert.rejects(send("join", code, other));
  assert.equal((await send("state", {}, other)).shops[0].role, "read");
  await send("logout", {}, other);
  await assert.rejects(send("state", {}, other), /Войдите снова/);
});
