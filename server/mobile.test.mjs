import { test } from "node:test";
import assert from "node:assert/strict";
import { makeClient } from "../mobile/src/api.mjs";
import { randomUUID } from "node:crypto";
import { makeServer } from "./api.mjs";
import { once } from "node:events";
test("Мобильный клиент сверяет потерянный ответ, сохраняет сессию и переживает перезапуск", async (t) => {
  const s = makeServer({ path: ":memory:" });
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  t.after(() => s.close());
  const url = "http://127.0.0.1:" + s.address().port + "/v1";
  const storage = new Map();
  const vault = {
    getItemAsync: (k) => storage.get(k),
    setItemAsync: (k, v) => storage.set(k, v),
    deleteItemAsync: (k) => storage.delete(k),
  };
  let count = 0,
    offline = false;
  const config = {
    url,
    vault,
    uuid: randomUUID,
    request: async (url, init) => {
      if (offline) throw Error("offline");
      const res = await fetch(url, init);
      if (url.endsWith("/commands")) {
        count++;
        offline = true;
        throw Error("lost");
      }
      return res;
    },
  };
  const a = makeClient(config);
  const creds = {
    phone: "+70000000018",
    password: randomUUID(),
    owner: "Тест",
    name: "Учебный",
  };
  const state = await a.auth("register", creds);
  await assert.rejects(
    a.save(state, {
      type: "client",
      data: { name: "Тест", phone: "+70000000000" },
    }),
  );
  assert(!JSON.stringify([...storage]).includes("Тест"));
  offline = false;
  const b = makeClient(config);
  const after = await b.restore();
  assert.equal(after.db.clients.length, 1);
  assert.equal(count, 1);
  assert(after.reconciled);
  await b.logout();
  assert.equal(await b.restore(), null);
  await assert.rejects(a.read(), (e) => e.status === 401);
});
test("Обрыв после платежа • запрос статуса вместо повторного списания, затем сверка с другим клиентом", async (t) => {
  const s = makeServer({ path: ":memory:", today: () => "2027-02-28" });
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  t.after(() => s.close());
  const url = "http://127.0.0.1:" + s.address().port + "/v1";
  function device(request) {
    const storage = new Map();
    const vault = {
      getItemAsync: (k) => storage.get(k),
      setItemAsync: (k, v) => storage.set(k, v),
      deleteItemAsync: (k) => storage.delete(k),
    };
    return makeClient({ url, vault, request, uuid: randomUUID });
  }
  let writes = 0,
    reads = 0;
  const a = device(async (url, init) => {
      const res = await fetch(url, init);
      if (url.includes("/status/")) reads++;
      if (
        url.endsWith("/commands") &&
        JSON.parse(init.body).type === "payment"
      ) {
        writes++;
        throw Error("lost");
      }
      return res;
    }),
    b = device();
  const input = {
    phone: "+70000000061",
    password: randomUUID(),
    owner: "Тест",
    name: "Магазин",
  };
  let state = await a.auth("register", input);
  state = await a.save(state, {
    type: "item",
    data: {
      name: "Товар",
      unit: "шт.",
      service: false,
      variants: [["", 30000]],
    },
  });
  state = await a.save(state, {
    type: "client",
    data: { name: "Тест", phone: "+70000000045" },
  });
  state = await a.save(state, {
    type: "deal",
    data: {
      key: randomUUID(),
      item: 1,
      qty: 1,
      variant: 0,
      clientId: 1,
      months: 3,
      pct: 0,
      deposit: 0,
    },
  });
  assert.equal(state.db.deals[0].start, "2027-02-28");
  const second = await b.auth("login", input);
  const payment = {
    type: "payment",
    data: {
      id: 125,
      event: { key: randomUUID(), value: 2000, date: state.day },
    },
  };
  const confirmed = await a.save(state, payment);
  assert(confirmed.reconciled && confirmed.applied);
  assert.equal(writes, 1);
  assert.equal(reads, 1);
  const replay = await b.save(second, payment);
  assert.equal(replay.version, confirmed.version);
  assert.equal(replay.db.deals[0].events.length, 1);
  const change = (patch) => ({
    ...payment,
    data: { ...payment.data, event: { ...payment.data.event, ...patch } },
  });
  await assert.rejects(
    b.save(second, change({ key: randomUUID() })),
    (e) => e.status === 409,
  );
  await assert.rejects(
    b.save(replay, change({ value: 1000 })),
    (e) => e.status === 409,
  );
  const latest = await b.read();
  assert.equal(latest.db.deals[0].events.length, 1);
  assert.equal(latest.db.deals[0].events[0].value, 2000);
});
test("Вход сотрудника с другого устройства, привязка магазина и отзыв сохранённой сессии", async (t) => {
  const server = makeServer({ path: ":memory:" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/v1";
  const device = () => {
    const data = new Map();
    const vault = {
      getItemAsync: (k) => data.get(k),
      setItemAsync: (k, x) => data.set(k, x),
      deleteItemAsync: (k) => data.delete(k),
    };
    return { open: () => makeClient({ url, vault, uuid: randomUUID }), data };
  };
  const ownerDevice = device(),
    workerDevice = device();
  const owner = ownerDevice.open(),
    worker = workerDevice.open();
  let state = await owner.auth("register", {
    phone: "+70000000056",
    password: randomUUID(),
    name: "Магазин",
    owner: "Админ",
  });
  const credentials = { login: "employee.test", password: randomUUID() };
  state = await owner.save(state, {
    type: "staff",
    data: { ...credentials, name: "Тест", rights: ["clients"] },
  });
  assert(!JSON.stringify([...ownerDevice.data]).includes(credentials.password));
  assert.equal((await owner.verifyStaff(credentials)).member.name, "Тест");
  assert(!(await owner.read()).db.member);
  const entry = await worker.auth("employee", credentials);
  assert.equal(entry.shopId, state.shopId);
  assert(
    !JSON.stringify([...workerDevice.data]).includes(credentials.password),
  );
  const second = workerDevice.open(),
    restored = await second.restore();
  assert.deepEqual(restored.db.member.rights, ["clients"]);
  await second.save(restored, {
    type: "client",
    data: { name: "Проверка", phone: "+70000000015" },
  });
  state = await owner.read();
  assert.equal(state.db.clients[0].name, "Проверка");
  await owner.save(state, {
    type: "staff",
    data: { id: 1, password: randomUUID() },
  });
  assert.equal(await workerDevice.open().restore(), null);
});

test("Первый вход владельца • подтверждение, новый магазин, повторный вход со второго устройства", async (t) => {
  let pin;
  const s = makeServer({
    path: ":memory:",
    sendCode: async (_, code) => {
      pin = code;
    },
  });
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  t.after(() => s.close());
  const url = "http://127.0.0.1:" + s.address().port + "/v1";
  const phone = "+70000000019";
  function mobile() {
    const store = new Map();
    const vault = {
      getItemAsync: (k) => store.get(k),
      setItemAsync: (k, v) => store.set(k, v),
      deleteItemAsync: (k) => store.delete(k),
    };
    return () => makeClient({ url, vault, uuid: randomUUID });
  }
  const one = mobile(),
    first = one();
  const { challenge } = await first.auth("owner-code", { phone });
  assert.equal(await one().restore(), null);
  const { registration } = await first.auth("owner-verify", {
    phone,
    challenge,
    code: pin,
  });
  assert.equal(await one().restore(), null);
  const state = await first.auth("owner-create", {
    phone,
    registration,
    name: "Север",
  });
  assert.equal((await one().restore()).db.shop.name, "Север");
  assert.equal(state.db.deals.length, 0);
  const second = mobile()();
  const next = await second.auth("owner-code", { phone });
  const again = await second.auth("owner-verify", {
    phone,
    challenge: next.challenge,
    code: pin,
  });
  assert.equal(state.shopId, again.shopId);
  await second.logout();
  assert.equal((await one().restore()).shopId, state.shopId);
});

test("Safety • потерянная попытка, поздний пакет, ручной повтор и проверка после перезапуска", async (t) => {
  const server = makeServer({ path: ":memory:", today: () => "2026-12-16" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/v1";
  const storage = new Map();
  const vault = {
    getItemAsync: (k) => storage.get(k),
    setItemAsync: (k, v) => storage.set(k, v),
    deleteItemAsync: (k) => storage.delete(k),
  };
  let lost,
    mode = "ok",
    writes = 0;
  const request = async (address, init) => {
    if (mode === "offline") throw Error("offline");
    if (
      address.endsWith("/commands") &&
      JSON.parse(init.body).type === "payment"
    ) {
      writes++;
      if (mode === "hold") {
        lost = [address, init];
        mode = "offline";
        throw Error("lost");
      }
      if (mode === "reject")
        return new Response(JSON.stringify({ error: "Проверьте запись" }), {
          status: 409,
        });
      if (mode === "drop") {
        await fetch(address, init);
        mode = "offline";
        throw Error("response");
      }
    }
    return fetch(address, init);
  };
  const config = { url, vault, uuid: randomUUID, request };
  const a = makeClient(config);
  let state = await a.auth("register", {
    phone: "+70000000029",
    name: "Тест",
    owner: "Анна",
    password: randomUUID(),
  });
  for (const [type, data] of [
    ["client", { name: "Покупатель", phone: "+70000000028" }],
    [
      "item",
      { name: "Товар", unit: "шт.", service: false, variants: [["", 15000]] },
    ],
    [
      "deal",
      {
        key: randomUUID(),
        item: 1,
        variant: 0,
        qty: 1,
        clientId: 1,
        months: 3,
        pct: 0,
        deposit: 0,
      },
    ],
  ])
    state = await a.save(state, { type, data });
  const pay = {
    type: "payment",
    data: {
      id: 125,
      event: {
        key: randomUUID(),
        date: state.day,
        value: 5000,
        method: "Наличные",
      },
    },
  };
  mode = "hold";
  const pending = await a.save(state, pay);
  assert.equal(pending.pending.status, "waiting");
  assert.equal(pending.db.deals[0].events.length, 0);
  await assert.rejects(a.save(pending, pay));
  mode = "ok";
  const b = makeClient(config);
  const missing = await b.restore();
  assert.equal(missing.pending.status, "missing");
  assert.equal(writes, 1);
  assert.equal((await fetch(...lost)).status, 409);
  assert.equal((await b.read()).pending.status, "missing");
  const ok = await b.retryPayment(missing.pending.id);
  assert.equal(ok.db.deals[0].events.length, 1);
  assert.equal(ok.db.deals[0].events[0].key, pay.data.event.key);
  await assert.rejects(b.retryPayment(missing.pending.id));
  mode = "drop";
  const uncertain = await b.save(ok, {
    ...pay,
    data: {
      ...pay.data,
      confirmed: true,
      event: { ...pay.data.event, key: randomUUID() },
    },
  });
  assert.equal(uncertain.pending.status, "waiting");
  mode = "ok";
  const confirmed = await b.read();
  assert(confirmed.applied && !confirmed.pending);
  assert.equal(confirmed.db.deals[0].events.length, 2);
  assert.equal(writes, 3);
  mode = "hold";
  const next = await b.save(confirmed, {
    ...pay,
    data: { ...pay.data, event: { ...pay.data.event, key: randomUUID() } },
  });
  await assert.rejects(b.discardPayment(next.pending.id));
  mode = "ok";
  const checked = await b.read();
  const returned = await b.discardPayment(checked.pending.id);
  assert(!returned.pending);
  assert.equal(writes, 4);
  const ownerSession = await vault.getItemAsync("rass.session.v2");
  const staff = {
    name: "Лейла",
    login: "leyla.test",
    password: randomUUID(),
    rights: ["payments"],
  };
  const withStaff = await b.save(returned, { type: "staff", data: staff });
  const worker = makeClient(config);
  const employee = await worker.auth("employee", {
    login: staff.login,
    password: staff.password,
  });
  await assert.rejects(worker.save(withStaff, pay));
  await assert.rejects(b.save(employee, pay));
  const attempt = () => ({
    ...pay,
    data: { ...pay.data, event: { ...pay.data.event, key: randomUUID() } },
  });
  mode = "hold";
  const staffPending = await worker.save(employee, attempt());
  mode = "ok";
  assert(!(await b.read()).pending);
  const staffMissing = await worker.read();
  assert.equal(staffMissing.pending.id, staffPending.pending.id);
  mode = "reject";
  await assert.rejects(
    worker.retryPayment(staffMissing.pending.id),
    (e) => e.status === 409,
  );
  mode = "ok";
  assert.equal((await worker.read()).pending?.id, staffMissing.pending.id);
  const staffId = withStaff.db.staff[0].id;
  const changed = await b.save(withStaff, {
    type: "staff",
    data: { id: staffId, rights: ["sales"] },
  });
  const limited = await worker.read();
  assert(!limited.pending && !limited.receipt);
  assert(!limited.db.queue);
  await assert.rejects(worker.retryPayment(staffPending.pending.id));
  mode = "hold";
  const draft = attempt();
  draft.data.event.photo = "data:image/jpeg;base64,QUJD";
  await b.save(changed, draft);
  mode = "ok";
  const fresh = makeClient(config);
  const another = await fresh.auth("register", {
    phone: "+70000000039",
    name: "Другой",
    owner: "Анна",
    password: randomUUID(),
  });
  assert(!another.pending);
  await assert.rejects(fresh.save(changed, pay));
  const other = makeClient(config);
  const original = await b.read();
  assert(original.pending.canRetry);
  await vault.setItemAsync("rass.session.v2", ownerSession);
  const withoutPhoto = await other.restore();
  assert(withoutPhoto.pending.missingPhoto && !withoutPhoto.pending.canRetry);
  assert(
    (await other.retryPayment(withoutPhoto.pending.id)).pending.missingPhoto,
  );
  await other.discardPayment(withoutPhoto.pending.id);
  mode = "hold";
  const stale = await b.save(changed, attempt());
  mode = "ok";
  await assert.rejects(
    other.save(changed, {
      type: "client",
      data: { name: "Ирина", phone: "+70000000055" },
    }),
    /предыдущую запись/,
  );
  const independent = makeClient({
    ...config,
    vault: {
      getItemAsync: (k) => (k === "rass.session.v2" ? ownerSession : null),
      setItemAsync: () => {},
      deleteItemAsync: () => {},
    },
  });
  await independent.restore();
  await independent.save(changed, {
    type: "client",
    data: { name: "Ирина", phone: "+70000000055" },
  });
  const before = writes;
  assert(!(await b.retryPayment(stale.pending.id)).pending.canRetry);
  assert.equal(before, writes);
});
test("05 • паузы автоматической проверки увеличиваются до минуты", async () => {
  const { checkDelay } = await import("../mobile/src/api.mjs");
  assert.deepEqual(
    [0, 1, 2, 3, 4, 1000].map(checkDelay),
    [12000, 24000, 48000, 60000, 60000, 60000],
  );
});

test("Timeline • точный поиск и изоляция паспорта по магазину", async (t) => {
  const server = makeServer({ path: ":memory:" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/v1";
  const device = () => {
    const store = new Map();
    return makeClient({
      url,
      uuid: randomUUID,
      vault: {
        getItemAsync: (k) => store.get(k),
        setItemAsync: (k, x) => store.set(k, x),
        deleteItemAsync: (k) => store.delete(k),
      },
    });
  };
  const a = device(),
    b = device(),
    seller = device();
  const start = (api, phone) =>
    api.auth("register", {
      phone,
      name: "Тест",
      owner: "Владелец",
      password: randomUUID(),
    });
  let state = await start(a, "+70000000053");
  await start(b, "+70000000054");
  const save = (type, data) => a.save(state, { type, data });
  state = await save("shop", { passportRequired: true });
  const client = { name: "Условный", phone: "+70000000055" },
    passport = "0000112233";
  await assert.rejects(save("client", client));
  await assert.rejects(save("client", { ...client, passport: "123" }));
  state = await save("client", { ...client, passport, shareDemo: true });
  assert(!JSON.stringify(state).includes(passport));
  assert.equal(state.db.clients[0].hasPassport, true);
  assert.equal((await a.passport(passport)).id, 1);
  assert.equal((await b.passport(passport)).id, null);
  await assert.rejects(
    save("client", { ...client, phone: "+70000000056", passport }),
  );
  await assert.rejects(
    save("client", { ...client, phone: "+70000000056", hasPassport: true }),
  );
  const credentials = { login: "test.sales", password: randomUUID() };
  state = await save("staff", {
    ...credentials,
    name: "Продавец",
    rights: ["sales"],
  });
  const staff = await seller.auth("employee", credentials);
  assert.equal((await seller.passport(passport)).id, 1);
  await assert.rejects(
    seller.save(staff, {
      type: "stop",
      data: { id: 1, action: "mark", confirmed: true, reason: "Тест" },
    }),
    (e) => e.status === 403,
  );
  assert(!JSON.stringify(staff).includes(passport));
  state = await save("item", {
    name: "Телефон",
    unit: "шт.",
    service: false,
    variants: [["", 15000]],
  });
  const issue = {
    key: randomUUID(),
    item: 1,
    variant: 0,
    qty: 1,
    clientId: 1,
    months: 3,
    pct: 0,
    deposit: 0,
  };
  await a.passport("0000112234");
  await assert.rejects(save("deal", issue), /Сверьте паспорт/);
  await a.passport(passport);
  state = await save("deal", issue);
  assert.equal(state.db.deals.length, 1);
  const network = await b.passport(passport);
  assert.equal(network.id, null);
  assert.equal(network.history.rest, 15000);
  assert(!JSON.stringify(network).includes(client.name));
  const local = await seller.passport(passport);
  assert(!local.all);
  assert.equal(local.history.rest, 15000);
  await assert.rejects(
    save("deal", { ...issue, key: randomUUID() }),
    /Сверьте паспорт/,
  );
  state = await save("payment", {
    id: state.db.deals[0].id,
    event: {
      value: 100,
      method: "Наличные",
      date: state.day,
      key: randomUUID(),
    },
  });
  assert.equal(state.db.deals[0].events[0].value, 100);
  assert.equal((await a.premium(1)).history.rest, 14900);
  await assert.rejects(seller.premium(1), (e) => e.status === 403);
  state = await save("client", { ...client, id: 1, shareDemo: false });
  assert.deepEqual(await b.passport(passport), { id: null });
  assert.equal((await a.passport(passport)).id, 1);
  await assert.rejects(
    save("client", {
      ...client,
      id: 1,
      passport: "1234000001",
      shareDemo: true,
    }),
    /0000/,
  );
});

test("5.2.1 • две сессии не могут повторно погасить остаток или сохранить устаревшую цену", async (t) => {
  const server = makeServer({ path: ":memory:" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/v1";
  function device() {
    const vault = new Map();
    return makeClient({
      url,
      uuid: randomUUID,
      vault: {
        getItemAsync: (k) => vault.get(k),
        setItemAsync: (k, v) => vault.set(k, v),
        deleteItemAsync: (k) => vault.delete(k),
      },
    });
  }
  const a = device(),
    b = device(),
    creds = {
      phone: "+70000000095",
      password: randomUUID(),
      name: "Учебный",
      owner: "Тест",
    };
  let state = await a.auth("register", creds);
  const add = async (type, data) => {
    state = await a.save(state, { type, data });
  };
  await add("item", {
    name: "Товар",
    unit: "шт.",
    service: false,
    variants: [["", 100000]],
  });
  await add("client", { name: "Тест", phone: "+70000000089" });
  const sale = (deposit) =>
    add("deal", {
      key: randomUUID(),
      item: 1,
      qty: 1,
      variant: 0,
      clientId: 1,
      months: 3,
      pct: 0,
      deposit,
    });
  await sale(70000);
  const stale = await b.auth("login", creds);
  const pay = (id, value) => ({
    type: "payment",
    data: {
      id,
      event: { key: randomUUID(), value, date: state.day, method: "Карта" },
    },
  });
  const reject = (promise) => assert.rejects(promise, (e) => e.status === 409);
  state = await a.save(state, pay(125, 20000));
  await reject(b.save(stale, pay(125, 15000)));
  const updated = await b.read();
  assert.equal(updated.db.deals[0].events.length, 1);
  await assert.rejects(b.save(updated, pay(125, 15000)));
  state = await a.save(state, pay(125, 10000));
  await reject(b.save(updated, pay(125, 10000)));
  assert.equal((await b.read()).db.deals[0].events.length, 2);
  await sale(90000);
  const old = await b.read();
  const settle = (value) => ({
    type: "settle",
    data: { id: 126, confirmed: true, reason: "Согласовано", value },
  });
  state = await a.save(state, pay(126, 2000));
  await reject(b.save(old, settle(90000)));
  const latest = await b.read();
  const deal = (s) => s.db.deals.find((d) => d.id === 126);
  assert.equal(deal(latest).total, 100000);
  await assert.rejects(b.save(latest, settle(90000)));
  const closed = await b.save(latest, settle(92000));
  assert.equal(deal(closed).priceChange.delta, -8000);
  assert.deepEqual(deal(closed).events, deal(latest).events);
  await reject(a.save(state, settle(92000)));
  state = await a.read();
  await sale(0);
  const id = state.db.deals[0].id,
    key = randomUUID();
  await add("conversation", {
    id,
    input: {
      kind: "Обещал заплатить",
      key,
      date: state.day,
      time: "15:00",
      amount: 5000,
    },
  });
  const pending = await b.read();
  const deadline = new Date(Date.parse(state.day) + 86400000)
    .toISOString()
    .slice(0, 10);
  const move = { id, key, from: state.day, date: deadline };
  await add("postpone", move);
  await reject(b.save(pending, { type: "postpone", data: move }));
  const task = (await b.read()).db.deals[0].task;
  assert.equal(task.date, deadline);
  assert.equal(task.amount, 5000);
  assert.equal(task.key, key);
});

test("Помощник • две сессии, потеря ответа об отмене, повтор и звонок", async (t) => {
  const { propose, callPrompt } = await import("../mobile/src/assistant.mjs");
  const { summary, day } = await import("../mobile/src/store.mjs");
  const server = makeServer({ path: ":memory:", today: () => day });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  let lose = false;
  function device() {
    const vault = new Map();
    return makeClient({
      url: "http://127.0.0.1:" + server.address().port + "/v1",
      uuid: randomUUID,
      request: async (url, init) => {
        const res = await fetch(url, init);
        if (lose && url.endsWith("/commands")) {
          lose = false;
          assert.equal(res.status, 200);
          throw Error("lost");
        }
        return res;
      },
      vault: {
        getItemAsync: (k) => vault.get(k),
        setItemAsync: (k, v) => vault.set(k, v),
        deleteItemAsync: (k) => vault.delete(k),
      },
    });
  }
  const a = device(),
    b = device();
  const credentials = {
    phone: "+70000000005",
    password: randomUUID(),
    name: "Учебный",
    owner: "Тест",
  };
  let state = await a.auth("register", credentials);
  const add = async (type, data) => {
    state = await a.save(state, { type, data });
  };
  await add("item", {
    name: "Товар",
    unit: "шт.",
    service: false,
    variants: [["", 100000]],
  });
  await add("client", { name: "Тест", phone: "+70000000089" });
  await add("deal", {
    key: randomUUID(),
    item: 1,
    qty: 1,
    variant: 0,
    clientId: 1,
    months: 3,
    pct: 0,
    deposit: 70000,
  });
  const id = state.db.deals[0].id;
  await add("payment", {
    id,
    event: { key: randomUUID(), value: 7000, method: "Наличные", date: day },
  });
  const previous = await b.auth("login", credentials);
  const prompt = "Последние 7000 клиент не оплачивал. Пересчитай остаток";
  assert.throws(() => propose(previous.db, 2, id, prompt));
  const { type, data } = propose(state.db, 1, id, prompt);
  const stale = propose(previous.db, 1, id, prompt);
  lose = true;
  await add(type, data);
  assert.equal(lose, false);
  assert.equal(summary(state.db.deals[0]).rest, 30000);
  const repeated = await b.save(previous, { type, data });
  assert.equal(repeated.version, state.version);
  assert.equal(repeated.db.deals[0].events[0].previous.value, 7000);
  await assert.rejects(
    b.save(previous, { type, data: stale.data }),
    (e) => e.status === 409,
  );
  const call = propose(state.db, 1, id, callPrompt);
  await add(call.type, call.data);
  const current = await b.read();
  assert.equal(current.db.deals[0].task.time, "11:00");
  assert.equal(summary(current.db.deals[0]).rest, 30000);
});

test("F02 R06 R07 D02 • восстановление копии с фото, договором и неподтверждённым взносом", async (t) => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { DatabaseSync, backup } = await import("node:sqlite");
  const dir = await mkdtemp(join(tmpdir(), "rass-audit-"));
  const path = join(dir, "store.sqlite");
  let server;
  async function start(file, port = 0) {
    server = makeServer({ path: file, today: () => "2026-12-16" });
    server.listen(port, "127.0.0.1");
    await once(server, "listening");
    return server.address().port;
  }
  async function stop() {
    const stopped = once(server, "close");
    server.close();
    await stopped;
  }
  t.after(async () => {
    if (server?.listening) await stop();
    await rm(dir, { recursive: true, force: true });
  });
  const port = await start(path);
  const vaultData = new Map();
  let offline = false;
  const cfg = {
    url: "http://127.0.0.1:" + port + "/v1",
    uuid: randomUUID,
    vault: {
      getItemAsync: (k) => vaultData.get(k),
      setItemAsync: (k, v) => vaultData.set(k, v),
      deleteItemAsync: (k) => vaultData.delete(k),
    },
    request: async (url, opts) => {
      if (offline) throw Error("offline");
      return fetch(url, {
        ...opts,
        headers: { ...opts.headers, Connection: "close" },
      });
    },
  };
  const app = makeClient(cfg);
  const photo =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAOj7ZL8AAAAASUVORK5CYII=";
  const password = randomUUID();
  let state = await app.auth("register", {
    phone: "+70000000028",
    name: "Учебный",
    owner: "Владелец",
    password,
  });
  state = await app.save(state, {
    type: "item",
    data: {
      name: "Учебный товар",
      unit: "шт.",
      service: false,
      variants: [["", 60000]],
      photo,
    },
  });
  state = await app.save(state, {
    type: "client",
    data: { name: "Покупатель", phone: "+70000000015" },
  });
  state = await app.save(state, {
    type: "deal",
    data: {
      key: randomUUID(),
      item: 1,
      clientId: 1,
      qty: 1,
      variant: 0,
      pricing: "balance",
      price: 60000,
      expectedPrice: 60000,
      months: 5,
      pct: 2.5,
      deposit: 10000,
      depositMethod: "Карта",
    },
  });
  const deal = state.db.deals[0];
  assert.equal(deal.total, 61250);
  assert.deepEqual(deal.parts, Array(5).fill(10250));
  offline = true;
  const failed = await app.save(state, {
    type: "payment",
    data: {
      id: deal.id,
      event: { key: randomUUID(), date: state.day, value: 5000, photo },
    },
  });
  assert.equal(failed.pending.status, "waiting");
  for (const marker of [password, "Покупатель", photo])
    assert(!JSON.stringify([...vaultData]).includes(marker));
  const sql = new DatabaseSync(path, { readOnly: true });
  try {
    await backup(sql, path + ".copy");
  } finally {
    sql.close();
  }
  await stop();
  await start(path + ".copy", port);
  offline = false;
  const fresh = makeClient(cfg);
  const recovered = await fresh.restore();
  const restored = recovered.db.deals[0];
  assert.equal(restored.total - restored.deposit, 51250);
  assert.equal(restored.events.length, 0);
  const image = fresh.image(recovered.db.items[0].photo);
  const res = await fetch(image.uri, { headers: image.headers });
  assert.equal(res.status, 200);
  assert.equal(
    Buffer.from(await res.arrayBuffer()).toString("base64"),
    photo.split(",")[1],
  );
  assert.equal(recovered.pending.missingPhoto, true);
  assert.equal(recovered.pending.canRetry, false);
  const blocked = await fresh.retryPayment(recovered.pending.id);
  assert.equal(blocked.db.deals[0].events.length, 0);
  await fresh.discardPayment(recovered.pending.id);
  await fresh.logout();
  assert.equal(vaultData.size, 0);
  assert.equal(await makeClient(cfg).restore(), null);
});

test("Несколько позиций • подтверждение при потере ответа, без повторного договора и взноса", async (t) => {
  const s = makeServer({ path: ":memory:", today: () => "2026-12-16" });
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  t.after(() => s.close());
  const storage = new Map();
  let sales = 0;
  const api = makeClient({
    url: "http://127.0.0.1:" + s.address().port + "/v1",
    uuid: randomUUID,
    vault: {
      getItemAsync: (k) => storage.get(k),
      setItemAsync: (k, v) => storage.set(k, v),
      deleteItemAsync: (k) => storage.delete(k),
    },
    request: async (url, init) => {
      const res = await fetch(url, init);
      if (url.endsWith("/commands") && JSON.parse(init.body).type === "deal") {
        sales++;
        throw Error("lost");
      }
      return res;
    },
  });
  let state = await api.auth("register", {
    phone: "+70000000064",
    password: randomUUID(),
    owner: "Тест",
    name: "Магазин",
  });
  state = await api.save(state, {
    type: "client",
    data: { name: "Тест", phone: "+70000000065" },
  });
  state = await api.save(state, {
    type: "item",
    data: {
      name: "Кресло",
      unit: "шт.",
      service: false,
      variants: [
        ["Серое", 6000],
        ["Синее", 7000],
      ],
    },
  });
  const lines = ["Серое", "Синее"].map((option, variant) => ({
    item: 1,
    product: "Кресло",
    qty: 1,
    variant,
    option,
    price: 6000 + 1000 * variant,
    expectedPrice: 6000 + 1000 * variant,
    unit: "шт.",
  }));
  const order = {
    key: randomUUID(),
    clientId: 1,
    lines,
    price: 13000,
    deposit: 3000,
    months: 2,
    pct: 0,
    rows: [
      { date: "2027-01-16", value: 5000 },
      { date: "2027-02-16", value: 5000 },
    ],
  };
  state = await api.save(state, { type: "draft", data: order });
  const saved = await api.save(state, {
    type: "deal",
    data: { ...order, draftKey: order.key },
  });
  assert.ok(saved.applied && saved.reconciled);
  assert.equal(sales, 1);
  assert.equal(saved.db.deals.length, 1);
  assert.equal(saved.db.deals[0].deposit, 3000);
  assert.equal(saved.db.deals[0].lines[1].option, "Синее");
  assert.equal(saved.db.drafts.length, 0);
});

test("Уведомления • одна сводка, чтение между устройствами, закрытие и изоляция магазина", async (t) => {
  let today = "2027-02-28";
  const server = makeServer({ path: ":memory:", today: () => today });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  function device() {
    const memory = new Map();
    return makeClient({
      url: "http://127.0.0.1:" + server.address().port + "/v1",
      uuid: randomUUID,
      vault: {
        getItemAsync: (k) => memory.get(k),
        setItemAsync: (k, v) => memory.set(k, v),
        deleteItemAsync: (k) => memory.delete(k),
      },
    });
  }
  const a = device(),
    b = device(),
    other = device();
  const input = {
    phone: "+70000000061",
    password: randomUUID(),
    owner: "Тест",
    name: "Магазин",
  };
  let state = await a.auth("register", input);
  await b.auth("login", input);
  await other.auth("register", { ...input, phone: "+70000000062" });
  assert.deepEqual((await a.notices()).rows, []);
  for (const [type, data] of [
    [
      "item",
      { name: "Товар", unit: "шт.", service: false, variants: [["", 30000]] },
    ],
    ["client", { name: "Тест", phone: "+70000000045" }],
    [
      "deal",
      {
        key: randomUUID(),
        item: 1,
        qty: 1,
        variant: 0,
        clientId: 1,
        months: 3,
        pct: 0,
        deposit: 0,
      },
    ],
  ])
    state = await a.save(state, { type, data });
  today = "2027-03-28";
  state = await a.read();
  const feed = await a.notices();
  assert.equal(feed.rows.length, 1);
  const [event] = feed.rows;
  assert.equal(event.amount, 10000);
  assert.equal(event.read, false);
  assert.equal((await other.notices({ read: [event.id] })).rows.length, 0);
  assert.equal((await b.notices({ read: [event.id] })).rows[0].open, true);
  assert.equal((await a.notices()).rows[0].read, true);
  await assert.rejects(
    b.notices({ settings: { foo: true } }),
    (e) => e.status === 422,
  );
  await a.save(state, {
    type: "payment",
    data: {
      id: state.db.deals[0].id,
      event: { date: today, key: randomUUID(), value: 10000 },
    },
  });
  assert.equal((await b.notices()).rows[0].open, false);
  await a.logout();
  await assert.rejects(a.notices(), (e) => e.status === 401);
});

test("Доставка • повтор задания, чек Expo, отзыв токена и оплата до отправки", async (t) => {
  const { DatabaseSync } = await import("node:sqlite");
  const { notificationStore } = await import("./notifications.mjs");
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  let now = Date.parse("2027-05-02T06:00:00Z");
  sql.exec(
    "CREATE TABLE shops(id INTEGER PRIMARY KEY); INSERT INTO shops VALUES(1); CREATE TABLE sessions(hash TEXT PRIMARY KEY,shop INTEGER,expires INTEGER); CREATE TABLE staff_sessions(hash TEXT,member INTEGER); CREATE TABLE live_staff(hash TEXT,blocked INTEGER); INSERT INTO sessions VALUES('one',1,9999999999999)",
  );
  const day = "2027-05-02";
  const deal = {
    id: 1,
    client: "Пример",
    clientId: 1,
    parts: [5000],
    dates: [day],
    events: [],
    deposit: 0,
    total: 5000,
  };
  const state = {
    day,
    shopId: 1,
    version: 1,
    db: { deals: [deal], items: [], shop: { timeZone: "Europe/Moscow" } },
  };
  const sent = [];
  const push = async (path, msg) => {
    sent.push([path, msg]);
    if (path === "getReceipts")
      return {
        pilot: { status: "error", details: { error: "DeviceNotRegistered" } },
      };
    return [{ status: "ok", id: "pilot" }];
  };
  const api = notificationStore(
    sql,
    () => state,
    (fn) => fn(),
    push,
    () => now,
  );
  const device = {
    token: "ExpoPushToken[test_12345]",
    installation: randomUUID(),
  };
  const start = api.request(state, undefined, "one", { device });
  assert.equal(start.enabled, true);
  await api.tick();
  await api.tick();
  assert.equal(sent.length, 1);
  assert.equal(sent[0][1][0].data.notice, start.rows[0].id);
  assert(!JSON.stringify(sent).includes("Пример"));
  now += 900001;
  await api.tick();
  assert.equal(sent[1][0], "getReceipts");
  assert.equal(api.request(state, undefined, "one", {}).enabled, false);
  api.request(state, undefined, "one", { device });
  deal.events = [{ date: day, value: 5000 }];
  await api.tick();
  assert.equal(sent.length, 2);
});

test("Уведомления владельцу • новый сеанс после включения центра", async (t) => {
  const server = makeServer({ path: ":memory:" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  function device() {
    const memory = new Map();
    return makeClient({
      url: "http://127.0.0.1:" + server.address().port + "/v1",
      uuid: randomUUID,
      vault: {
        getItemAsync: (k) => memory.get(k),
        setItemAsync: (k, v) => memory.set(k, v),
        deleteItemAsync: (k) => memory.delete(k),
      },
    });
  }
  const a = device(),
    b = device();
  const input = {
    phone: "+70000000067",
    password: randomUUID(),
    owner: "Тест",
    name: "Магазин",
  };
  await a.auth("register", input);
  await a.notices();
  await b.auth("login", input);
  const { rows } = await a.notices();
  assert.equal(rows[0].kind, "security");
  assert(!JSON.stringify(rows).includes(input.phone));
  const seen = await a.notices({ read: [rows[0].id] });
  assert.equal(seen.rows[0].read, true);
});
