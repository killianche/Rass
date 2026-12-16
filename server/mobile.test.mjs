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
  await assert.rejects(b.save(second, payment), (e) => e.status === 409);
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
