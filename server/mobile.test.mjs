import test from "node:test";
import assert from "node:assert/strict";
import { destination, credentials } from "../mobile/access.mjs";
import { schedule, demoPlan, applyPayment } from "../mobile/schedule.mjs";
import { balance } from "./api.mjs";
test("Мобильный график совпадает с сервером, включая округление и конец месяца", () => {
  for (const total of [10000, 999, 1000000])
    for (const months of [1, 3, 12, 120])
      for (const paid of [0, 777, total - 1, total]) {
        const plan = { total, months, first: "2028-01-31" };
        const result = balance(plan, paid);
        const rows = schedule({ ...plan, remaining: result.remaining });
        assert.equal(
          rows.reduce((n, r) => n + r.value, 0),
          total - paid,
        );
        assert.equal(rows[0]?.date ?? null, result.next);
        assert.equal(rows[0]?.value ?? 0, result.due);
      }
});
test("Демо — просрочка, оплата, остаток, переплата", () => {
  const p = demoPlan(true);
  assert.equal(p.late, 12000);
  const next = applyPayment(p, 12000);
  assert.equal(next.late, 0);
  assert.equal(next.next, "2026-12-18");
  const n = applyPayment(next, 6000);
  assert.equal(n.remaining, 12000);
  assert.equal(n.next, "2027-01-18");
  assert.throws(() => applyPayment(n, 12001));
  assert.equal(applyPayment(n, 12000).next, null);
});
import { createDemo } from "../mobile/schedule.mjs";
test("Дополнительная рассрочка с остатком в последнем взносе", () => {
  const p = createDemo(1043, 10000, 3, "31.01.2027");
  assert.deepEqual(
    schedule(p).map((x) => x.value),
    [3333, 3333, 3334],
  );
  assert.equal(applyPayment(p, 3333).next, "2027-02-28");
  assert.throws(() => createDemo(1, 10000, 6, "31.02.2027"));
});

test("Первый вход ведёт к настройке, единственному магазину или выбору", async () => {
  assert.deepEqual(destination({ shops: [], linked: false }), {
    page: "setup",
    shop: null,
  });
  assert.deepEqual(destination({ shops: [], linked: true }), {
    page: "home",
    shop: null,
  });
  assert.deepEqual(destination({ shops: [{ id: 8 }], linked: true }), {
    page: "home",
    shop: 8,
  });
  const multiple = { shops: [{ id: 1 }, { id: 4 }] };
  assert.deepEqual(destination(multiple), { page: "choose", shop: null });
  assert.deepEqual(destination(multiple, 4), { page: "home", shop: 4 });
  assert.deepEqual(destination(multiple, 7), { page: "choose", shop: null });
  assert.deepEqual(destination({ ...multiple, linked: true }, null), {
    page: "home",
    shop: null,
  });
});
test("Пароль без обрезки, старый вход и отдельные ошибки регистрации", async () => {
  const valid = { login: " Orbita_1 ", password: "  пароль", name: " Тест " };
  assert.deepEqual(credentials(valid, false).args, {
    login: "orbita_1",
    password: "  пароль",
  });
  assert.ok(credentials(valid, true).errors.password);
  assert.deepEqual(
    Object.keys(
      credentials({ ...valid, name: " ", login: "я" }, true).errors,
    ).sort(),
    ["login", "name", "password"],
  );
  assert.equal(
    credentials({ ...valid, password: "🌎".repeat(15) }, true).args.name,
    "Тест",
  );
  assert.ok(
    credentials({ ...valid, password: "x".repeat(129) }, true).errors.password,
  );
});

test("Поиск по имени и телефону, ближайший взнос и просрочка без изменения итогов", async () => {
  const store = await import("../mobile/store.mjs").catch(() => null);
  assert.ok(store, "Нужны фильтры магазина");
  const rows = [
    {
      name: "Лейла Саидова",
      phone: "79111111110",
      today: 0,
      late: 0,
      remaining: 0,
      next: null,
    },
    {
      name: "Пётр Петров",
      phone: "79112223344",
      today: 100,
      late: 0,
      remaining: 300,
      next: "2026-12-14",
    },
    {
      name: "Лейла Саидова",
      phone: "79111111111",
      today: 0,
      late: 90,
      remaining: 900,
      next: "2026-12-01",
    },
  ];
  assert.deepEqual(store.visible(rows, "8 (911) 222-33-44", "all"), [rows[1]]);
  assert.deepEqual(store.visible(rows, "петр", "today"), [rows[1]]);
  assert.deepEqual(store.visible(rows, "Саидова Лейла", "late"), [rows[2]]);
  assert.deepEqual(store.visible(rows, "", "all"), [rows[2], rows[1], rows[0]]);
  assert.deepEqual(store.visible(rows, "петр", "late"), []);
  assert.deepEqual(store.totals(rows), {
    remaining: 1200,
    today: 100,
    late: 90,
  });
});
test("Предпросмотр рассрочки без округления суммы и подмены несуществующей даты", async () => {
  const store = await import("../mobile/store.mjs").catch(() => null);
  assert.ok(store, "Нужен предпросмотр");
  const draft = { total: "10 000", months: "3", first: "31.01.2027" };
  assert.deepEqual(
    store.preview(draft).rows.map((x) => [x.date, x.value]),
    [
      ["2027-01-31", 3333],
      ["2027-02-28", 3333],
      ["2027-03-31", 3334],
    ],
  );
  for (const patch of [
    { total: "1e5" },
    { total: "2" },
    { first: "29.02.2027" },
    { months: "121" },
    { total: "10,01" },
  ])
    assert.ok(store.preview({ ...draft, ...patch }).error);
});
test("Сборка с сервером требует адрес HTTPS API без встроенных данных доступа", async () => {
  const cfg = await import("../ci/endpoint.mjs").catch(() => null);
  assert.ok(cfg, "Нужна проверка адреса сервера для сборки");
  for (const url of [
    "",
    "http://example.com/api",
    "https://example.com",
    "https://name@example.com/api",
    "https://example.com/api?q=1",
  ])
    assert.throws(() => cfg.checkEndpoint(url));
  assert.equal(
    cfg.checkEndpoint("https://test.example.com/api"),
    "https://test.example.com/api",
  );
});

import * as ledger from "../mobile/store.mjs";
const day = "2026-12-29";
function customer(id, plans) {
  return { id, name: "Клиент " + id, ...ledger.statement(plans, day) };
}
function single(id, first, remaining = 100) {
  return { id, first, remaining, months: 1, total: 100 };
}
test("Периоды 1, 7 и 30 дней включают сегодня. Два взноса в один день раскрываются по номерам", () => {
  const one = customer(1, [
    single(10, day),
    single(11, day, 40),
    single(12, "2027-01-04"),
    single(13, "2027-01-05"),
    single(14, "2027-01-27"),
    single(15, "2027-01-28"),
    single(16, day, 0),
  ]);
  const two = customer(2, [single(20, "2026-12-30")]);
  assert.ok(one.events);
  const week = ledger.agenda([two, one], 7);
  assert.equal(week.total, 340);
  assert.deepEqual(
    week.items.map((x) => [x.date, x.value]),
    [
      [day, 140],
      ["2026-12-30", 100],
      ["2027-01-04", 100],
    ],
  );
  assert.deepEqual(
    week.items[0].parts.map((p) => p.plan),
    [10, 11],
  );
  assert.equal(ledger.agenda([two, one], 1).total, 140);
  assert.equal(ledger.agenda([two, one], 30).total, 540);
  assert.equal(ledger.agenda([], 7).total, 0);
});
test("Просрочки объединяются по человеку, не скрывая будущих взносов. Частичная оплата и закрытие", () => {
  const plan = {
    id: 11,
    first: "2026-10-30",
    months: 3,
    total: 300,
    remaining: 250,
    payments: [],
  };
  const a = customer(1, [plan, single(12, "2026-12-01"), single(13, day)]);
  const b = customer(2, [
    { ...single(20, "2026-12-28"), total: 400, remaining: 400 },
  ]);
  assert.ok(a.events);
  const late = ledger.arrears([b, a]);
  assert.deepEqual(
    late.map((x) => [x.person.id, x.value, x.days, x.parts.length]),
    [
      [1, 250, 60, 2],
      [2, 400, 1, 1],
    ],
  );
  assert.equal(ledger.arrears([b, a], true)[0].person.id, 2);
  assert.equal(ledger.agenda([a], 7).total, 200);
  assert.equal(ledger.agenda([a], 1).total, 100);
  const paid = customer(1, [applyPayment(plan, 150)]);
  assert.deepEqual(ledger.arrears([paid]), []);
  assert.equal(ledger.agenda([paid], 7).total, 100);
});

test("Мобильные размеры Rass учитывают системный текст, узкое окно и большие суммы", async () => {
  const rules = await import("../mobile/metrics.mjs").catch(() => null);
  assert.ok(rules, "Нужна общая шкала размеров");
  const { metrics, layoutFor, amountSize } = rules;
  assert.equal(metrics("ios").body, 17);
  assert.equal(metrics("android").body, 16);
  for (const os of ["android", "ios"]) {
    const m = metrics(os);
    assert.ok(m.touch >= 48 && m.action >= m.touch);
    assert.equal(m.icon, 24);
    assert.ok(m.caption >= 14 && m.navigation >= 12);
  }
  assert.equal(layoutFor(390, 1).nav, "labels");
  assert.equal(layoutFor(320, 1).nav, "labels");
  assert.equal(layoutFor(320, 2).nav, "icons");
  assert.equal(layoutFor(390, 1).iconSize, 24);
  assert.equal(layoutFor(320, 2).iconSize, 28);
  assert.ok(layoutFor(360, 1.5).stack);
  assert.ok(layoutFor(430, 2).stack);
  assert.equal(layoutFor(390, 1).stack, false);
  assert.equal(amountSize(26100, 382, 1), 54);
  assert.ok(amountSize(1000000000, 288, 1) < amountSize(26100, 288, 1));
  assert.ok(amountSize(26100, 320, 1.3) * 1.3 >= amountSize(26100, 320, 1));
  assert.ok(amountSize(1000000000, 280, 1) >= 20);
  const large = amountSize(1000000000, 280, 2);
  assert.ok(large >= 17 && large * 2 <= 36);
});

test("Длинные суммы переносятся по тысячам, знак рубля остаётся с цифрами", async () => {
  const { money } = await import("../mobile/store.mjs");
  assert.equal(money(1000023600), "1 000 023 600\u00a0₽");
  assert.equal(money(0), "0\u00a0₽");
});

test("Демо показывает автора и остатки выбранного взноса", async () => {
  const { paymentRows } = await import("../mobile/records.mjs");
  const first = applyPayment(demoPlan(), 6000);
  const [now, before] = paymentRows(first);
  assert.ok(now.employee && before.employee);
  assert.deepEqual(
    [before.before, before.after, now.before, now.after],
    [24000, 18000, 18000, 12000],
  );
});

test("До подтверждения обновлённой карточки проверку можно возобновить", async () => {
  const { journal } = await import("../mobile/records.mjs");
  let disk;
  const storage = {
    getItemAsync: async () => disk,
    setItemAsync: async (_, value) => {
      disk = value;
    },
    deleteItemAsync: async () => {
      disk = null;
    },
  };
  const records = () => journal(storage, "demo", 7);
  const state = { u: { id: 7 }, shops: [{ id: 1, role: "owner" }] };
  const body = {
    shop: 1,
    client: 2,
    plan: 3,
    value: 4000,
    expected: 10000,
    request: "first",
  };
  await records().send("pay", body, async () => ({ id: 44 }));
  assert.ok(disk);
  const res = await records().resume(state, async (op, args) => {
    assert.equal(op, "checkPayment");
    assert.equal(args.request, "first");
    return { recorded: true, id: 44 };
  });
  assert.equal(res.id, 44);
  await records().clear();
  assert.equal(disk, null);
});
