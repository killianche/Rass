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
