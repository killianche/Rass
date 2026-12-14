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
  await b("plan", {
    ...args,
    shop: second,
    client: other,
    request: "second-store",
  });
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

async function storeFixture(t) {
  const { server, db } = app(":memory:", false, "y".repeat(32));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    db.close();
  });
  async function send(key, op, body = {}) {
    const response = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api",
      {
        method: "POST",
        headers: { Authorization: "Bearer " + key },
        body: JSON.stringify({ op, ...body }),
      },
    );
    const result = await response.json();
    if (!response.ok)
      throw Object.assign(Error(result.error), { status: response.status });
    return result;
  }
  async function user(login) {
    const { key } = await send("", "register", {
      login,
      name: login,
      password: "y".repeat(16),
    });
    return (op, body) => send(key, op, body);
  }
  const a = await user("owner");
  const { id: shop } = await a("createShop", { name: "Орбита" });
  const { id: second } = await a("createShop", { name: "Второй" });
  db.exec("UPDATE shops SET verified=1");
  const { id: client } = await a("add", {
    shop,
    name: "Пример",
    phone: "79000000000",
    passport: "0000 000001",
  });
  const { id: other } = await a("add", {
    shop: second,
    passport: "0000 000001",
    found: true,
  });
  const first = new Date(Date.now() + 10800000).toISOString().slice(0, 10);
  const args = {
    shop,
    client,
    total: 12000,
    first,
    months: 3,
    request: "op-A",
  };
  return { a, shop, second, client, other, args, user, db };
}

test("Список магазина суммирует взносы одного дня и просрочку только своих клиентов", async (t) => {
  const { a, shop, second, other, args } = await storeFixture(t);
  await a("plan", args);
  await a("plan", { ...args, total: 3000, request: "B" });
  await a("plan", { ...args, shop: second, client: other, request: "C" });
  const [row] = (await a("list", { shop })).clients;
  assert.equal(row.remaining, 15000);
  assert.equal(row.due, 5000);
  assert.equal(row.today, 5000);
  assert.equal(row.next, args.first);
  assert.equal("passport" in row, false);
  await a("plan", { ...args, total: 6000, first: "2020-01-31", request: "D" });
  const [late] = (await a("list", { shop })).clients;
  assert.equal(late.late, 6000);
  assert.equal(late.today, 5000);
  assert.equal(late.next, "2020-01-31");
  assert.equal(late.remaining, 21000);
});
test("Ключ рассрочки связан с параметрами, клиентом, магазином и сотрудником", async (t) => {
  const { a, shop, second, other, args, user } = await storeFixture(t);
  const e = await user("staff");
  await e("join", await a("staff", { shop, role: "edit" }));
  assert.deepEqual(await a("checkPlan", args), { recorded: false });
  const result = await a("plan", args);
  assert.deepEqual(await a("checkPlan", args), {
    recorded: true,
    id: result.id,
  });
  assert.deepEqual(await a("plan", args), result);
  for (const patch of [
    { total: 10000 },
    { months: 4 },
    { first: "2020-02-01" },
    { shop: second, client: other },
  ])
    await assert.rejects(a("plan", { ...args, ...patch }), { status: 409 });
  await assert.rejects(e("plan", args), { status: 409 });
  assert.equal((await a("detail", args)).plans.length, 1);
});
test("Оплата после потери ответа, изменение суммы и одновременная работа двух сотрудников", async (t) => {
  const { a, shop, client, args, user, db } = await storeFixture(t);
  const e = await user("clerk");
  await e("join", await a("staff", { shop, role: "edit" }));
  await a("plan", args);
  await a("plan", { ...args, request: "op-B" });
  const { plans } = await a("detail", args);
  const body = {
    shop,
    client,
    plan: plans[0].id,
    request: "money-1",
    value: 4000,
    expected: 12000,
  };
  assert.deepEqual(await a("checkPayment", body), { recorded: false });
  const original = await a("pay", body);
  assert.deepEqual(await a("checkPayment", body), {
    recorded: true,
    id: original.id,
  });
  assert.deepEqual(await a("pay", body), original);
  await assert.rejects(a("pay", { ...body, value: 1000 }), { status: 409 });
  await assert.rejects(a("pay", { ...body, plan: plans[1].id }), {
    status: 409,
  });
  await assert.rejects(e("pay", body), { status: 409 });
  await assert.rejects(e("pay", { ...body, request: "money-2" }), {
    status: 409,
  });
  assert.equal(db.prepare("select count(*) n from payments").get().n, 1);
  await e("pay", { ...body, request: "money-2", expected: 8000 });
  const p = (await a("detail", args)).plans[0];
  assert.equal(p.remaining, 4000);
  assert.equal(p.payments[0].employee, "clerk");
  assert.match(p.payments[0].created, /T\d\d:\d\d/);
});
test("Владелец меняет права сотрудника, наблюдатель не может повысить себе роль", async (t) => {
  const { a, shop, args, user } = await storeFixture(t);
  const e = await user("reader");
  await e("join", await a("staff", { shop, role: "read" }));
  const { u } = await e("state");
  const change = { shop, id: u.id, role: "edit" };
  await assert.rejects(e("role", change));
  await assert.rejects(a("role", { ...change, role: "owner" }));
  await a("role", change);
  await e("plan", args);
  await a("role", { ...change, role: "read" });
  await assert.rejects(e("plan", { ...args, request: "C" }));
  await a("remove", { shop, id: u.id });
  await assert.rejects(e("detail", args));
});
test("Календарь магазина содержит только свои номера и остатки взносов, в том числе после оплаты", async (t) => {
  const { a, shop, second, other, args } = await storeFixture(t);
  const { id } = await a("plan", args);
  await a("plan", { ...args, shop: second, client: other, request: "other" });
  const list = await a("list", { shop });
  assert.equal(list.businessDay, args.first);
  const current = (response) =>
    response.clients[0].events
      .filter((e) => e.days === 0)
      .map((e) => [e.plan, e.value]);
  assert.deepEqual(current(list), [[id, 4000]]);
  await a("pay", {
    shop,
    client: args.client,
    plan: id,
    value: 1000,
    expected: 12000,
    request: "partial",
  });
  assert.deepEqual(current(await a("list", { shop })), [[id, 3000]]);
});

test("После перезапуска проверяем рассрочку и точный взнос из двух одинаковых без повторной отправки", async (t) => {
  const { a, shop, client, args, user, db } = await storeFixture(t);
  const staff = await user("restart");
  await staff("join", await a("staff", { shop, role: "edit" }));
  const { u } = await staff("state");
  const { journal, paymentRows } = await import("../mobile/records.mjs");
  const storage = new Map();
  const device = {
    setItemAsync: async (key, value) => storage.set(key, value),
    getItemAsync: async (key) => storage.get(key),
    deleteItemAsync: async (key) => storage.delete(key),
  };
  const start = (id = u.id) => journal(device, "test", id);
  const check = async (op, body) => {
    assert.ok(["checkPlan", "checkPayment"].includes(op));
    return staff(op, body);
  };
  const lost = async (op, body) => {
    assert.ok(storage.size);
    await staff(op, body);
    throw Object.assign(Error("обрыв"), { uncertain: true });
  };
  await assert.rejects(start().send("plan", args, lost), /обрыв/);
  assert.equal(await start(999).resume(await a("state"), check), null);
  const first = await start().resume(await staff("state"), check);
  assert.ok(first.recorded);
  assert.equal(first.plan, (await a("detail", args)).plans[0].id);
  await start().clear();
  const body = {
    shop,
    client,
    plan: first.plan,
    request: "one",
    expected: 12000,
    value: 4000,
  };
  await assert.rejects(start().send("pay", body, lost), /обрыв/);
  await a("pay", { ...body, request: "two", expected: 8000 });
  for (let i = 0; i < 2; i++) {
    const found = await start().resume(await staff("state"), check);
    const p = (await staff("detail", args)).plans[0];
    const [later, earlier] = paymentRows(p);
    assert.equal(found.id, earlier.id);
    assert.notEqual(found.id, later.id);
    assert.equal(earlier.employee, "restart");
    assert.deepEqual(
      [earlier.before, earlier.after, later.after],
      [12000, 8000, 4000],
    );
    assert.equal(db.prepare("select count(*) n from payments").get().n, 2);
  }
  await a("remove", { shop, id: u.id });
  assert.equal(await start().resume(await staff("state"), check), null);
  assert.equal(storage.size, 0);
});

test("Проверка неотправленной операции не создаёт запись и не заменяет незавершённую", async (t) => {
  const { a, args, db } = await storeFixture(t);
  const { journal } = await import("../mobile/records.mjs");
  const state = await a("state");
  let saved,
    calls = 0;
  const log = journal(
    {
      setItemAsync: async (_, v) => {
        saved = v;
      },
      getItemAsync: async () => saved,
      deleteItemAsync: async () => {
        saved = null;
      },
    },
    "test",
    state.u.id,
  );
  const offline = async () => {
    calls++;
    throw Object.assign(Error("обрыв"), { uncertain: true });
  };
  await assert.rejects(
    log.send("plan", { ...args, phone: "ignore", passport: "ignore" }, offline),
    /обрыв/,
  );
  assert.ok(!saved.includes("ignore"));
  await assert.rejects(
    log.send("plan", { ...args, request: "other" }, offline),
  );
  assert.equal(calls, 1);
  await assert.rejects(log.resume(state, offline), /обрыв/);
  assert.equal((await log.resume(state, a)).recorded, false);
  assert.equal(db.prepare("select count(*) n from plans").get().n, 0);
  await log.clear();
  assert.equal(await log.resume(state, a), null);
  await assert.rejects(log.send("plan", { ...args, total: 0 }, a));
  assert.equal(saved, null);
});

test("Первый взнос, сверка при потере ответа, совпадение графика и остатка", async (t) => {
  const { a, shop, args } = await storeFixture(t);
  const body = { ...args, deposit: 3000 };
  const result = await a("plan", body);
  assert.equal((await a("checkPlan", body)).id, result.id);
  await assert.rejects(a("checkPlan", args), { status: 409 });
  await assert.rejects(a("plan", { ...body, deposit: 5000 }), { status: 409 });
  for (const deposit of [-1, 1.5, "100", 11999, 12000])
    await assert.rejects(a("plan", { ...args, deposit, request: "bad" }));
  const [plan] = (await a("detail", args)).plans;
  assert.equal(plan.payments.length, 1);
  assert.equal(plan.payments[0].value, 3000);
  assert.equal(plan.remaining, 9000);
  assert.equal((await a("list", { shop })).clients[0].today, 3000);
  await a("pay", {
    ...args,
    plan: result.id,
    value: 1000,
    expected: 9000,
    request: "B",
  });
  const [p] = (await a("detail", args)).plans;
  assert.deepEqual([p.remaining, p.due, p.payments.length], [8000, 2000, 2]);
  const [row] = (await a("list", { shop })).clients;
  assert.equal(row.planned, 3000);
  assert.equal(row.received, 4000);
  assert.equal(row.accounts[0].remaining, 8000);
  assert.equal(row.accounts[0].next, args.first);
});

test("Исправление только владельцем, сверка версии, неизменяемая история и журнал магазина", async (t) => {
  const { a, shop, args, client, second, user, db } = await storeFixture(t);
  const e = await user("seller");
  await e("join", await a("staff", { shop, role: "edit" }));
  const { id: plan } = await e("plan", { ...args, deposit: 3000 });
  const pay = {
    shop,
    client,
    plan,
    value: 3000,
    request: "paid",
    expected: 9000,
  };
  const { id: payment } = await e("pay", pay);
  const read = async () => (await a("detail", args)).plans[0];
  const change = {
    shop,
    client,
    plan,
    payment,
    value: 1000,
    reason: "Ошибка суммы",
    version: (await read()).version,
    request: "revision",
  };
  await assert.rejects(e("correct", change));
  await assert.rejects(a("correct", { ...change, reason: "  " }));
  await assert.rejects(a("correct", { ...change, value: 11000 }));
  await assert.rejects(a("correct", { ...change, shop: second }));
  const saved = await a("correct", change);
  assert.deepEqual(await a("correct", change), saved);
  await assert.rejects(a("correct", { ...change, value: 1100 }), {
    status: 409,
  });
  await assert.rejects(a("correct", { ...change, request: "stale" }), {
    status: 409,
  });
  const p = await read();
  assert.equal(p.payments[0].value, 1000);
  assert.equal(p.payments[0].employee, "seller");
  assert.equal(p.payments[0].correction.reason, change.reason);
  assert.equal(p.remaining, 8000);
  assert.equal((await a("list", { shop })).clients[0].today, 2000);
  assert.equal(
    db.prepare("SELECT value FROM payments WHERE id=?").get(payment).value,
    3000,
  );
  assert.equal((await e("pay", pay)).id, payment);
  const terms = {
    ...args,
    plan,
    total: 15000,
    deposit: 2000,
    version: p.version,
    reason: "Уточнение суммы",
    request: "fix",
  };
  await assert.rejects(e("terms", terms));
  await a("terms", terms);
  assert.equal((await read()).remaining, 12000);
  assert.equal((await e("checkPlan", { ...args, deposit: 3000 })).id, plan);
  await assert.rejects(e("activity", { shop }));
  const events = (await a("activity", { shop })).items;
  assert.deepEqual(
    events.map((x) => x.kind),
    ["terms", "correct", "pay", "plan"],
  );
  assert.equal(events[1].data.previous, 3000);
  assert.equal(events[1].employee, "owner");
  assert.equal(events[2].employee, "seller");
  assert.deepEqual((await a("activity", { shop: second })).items, []);
});

test("Заметки магазина, обещанная дата, частичный взнос, погашение и отзыв прав", async (t) => {
  const { a, shop, client, args, user, second, other } = await storeFixture(t);
  const e = await user("manager");
  await e("join", await a("staff", { shop, role: "edit" }));
  const { id: plan } = await a("plan", {
    ...args,
    months: 1,
    first: "2020-01-01",
  });
  const detail = async () => await a("detail", args);
  const promise = {
    shop,
    client,
    plan,
    version: (await detail()).plans[0].version,
    date: args.first,
    request: "follow",
  };
  await assert.rejects(e("promise", { ...promise, date: "2020-01-01" }));
  await assert.rejects(e("promise", { ...promise, date: "2029-02-29" }));
  await e("promise", promise);
  await e("promise", promise);
  const note = {
    shop,
    client,
    text: "Перезвонить после обеда",
    request: "note-1",
  };
  await e("note", note);
  await e("note", note);
  assert.equal((await detail()).notes.length, 1);
  assert.equal(
    (await a("detail", { shop: second, client: other })).notes.length,
    0,
  );
  assert.equal(
    (await a("detail", { shop: second, client: other })).other[0].promise,
    undefined,
  );
  const row = async () => (await a("list", { shop })).clients[0];
  assert.equal((await row()).late, 12000);
  assert.equal((await row()).events[0].promise, args.first);
  await e("pay", { shop, client, plan, value: 2000, request: "partial" });
  assert.equal((await row()).events[0].promise, args.first);
  await e("pay", { shop, client, plan, value: 10000, request: "rest" });
  assert.equal((await detail()).plans[0].promise, null);
  assert.equal((await row()).late, 0);
  await a("role", { shop, id: (await e("state")).u.id, role: "read" });
  await assert.rejects(e("note", { ...note, request: "unauthorized" }));
  await assert.rejects(e("promise", promise));
  await a("remove", { shop, id: (await e("state")).u.id });
  await assert.rejects(e("detail", args));
});

test("Директор фильтрует журнал по сотруднику, видит смену прав и отзыв, журнал не теряет автора", async (t) => {
  const { a, shop, args, user } = await storeFixture(t);
  const e = await user("cashier");
  await e("join", await a("staff", { shop, role: "edit" }));
  const { id } = (await e("state")).u;
  await e("plan", args);
  await a("role", { shop, id, role: "read" });
  await a("remove", { shop, id });
  const log = await a("activity", { shop });
  assert.deepEqual(
    log.items.map((x) => x.kind),
    ["remove", "role", "plan"],
  );
  assert.equal(log.items[0].name, "cashier");
  assert.deepEqual(
    (await a("activity", { shop, employee: id })).items.map((x) => x.kind),
    ["plan"],
  );
  await assert.rejects(e("activity", { shop, employee: id }));
});

test("Дата фактической оплаты отделена от времени записи и участвует в сверке", async (t) => {
  const { a, shop, client, args } = await storeFixture(t);
  const { id: plan } = await a("plan", args);
  const pay = {
    shop,
    client,
    plan,
    request: "old-date",
    value: 500,
    paidOn: "2025-02-02",
  };
  await assert.rejects(a("pay", { ...pay, paidOn: "2099-12-01" }));
  await assert.rejects(a("pay", { ...pay, paidOn: "2025-02-29" }));
  await a("pay", pay);
  await assert.rejects(a("checkPayment", { ...pay, paidOn: "2025-02-03" }), {
    status: 409,
  });
  const [entry] = (await a("detail", args)).plans[0].payments;
  assert.equal(entry.paidOn, "2025-02-02");
  assert.equal(entry.created.slice(0, 10), args.first);
});
