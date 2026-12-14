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

test("Первоначальный взнос учитывается один раз и не сдвигает первый срок", async () => {
  const { preview, statement } = await import("../mobile/store.mjs");
  const draft = {
    total: "60 000",
    deposit: "12 000",
    months: "4",
    first: "31.01.2027",
  };
  const form = preview(draft);
  assert.equal(form.args.deposit, 12000);
  assert.deepEqual(
    form.rows.map((x) => x.value),
    [12000, 12000, 12000, 12000],
  );
  for (const deposit of ["60000", "59999", "-1", "1,5", "1e3"])
    assert.ok(preview({ ...draft, deposit }).error);
  const p = createDemo(1, 60000, 4, draft.first, 12000);
  assert.equal(p.remaining, 48000);
  assert.equal(p.payments[0].initial, true);
  assert.equal(statement([p], "2027-01-31").today, 12000);
  assert.equal(applyPayment(p, 3000).due, 9000);
  assert.deepEqual(balance(p, 3000, "2027-02-01"), {
    remaining: 45000,
    late: 9000,
    due: 9000,
    next: "2027-01-31",
  });
});

test("Обещанные оплаты относятся к конкретной рассрочке. Остальная просрочка не исчезает", async () => {
  const store = await import("../mobile/store.mjs");
  const rows = [
    {
      id: 1,
      name: "А",
      late: 9000,
      events: [
        { days: -10, plan: 4, value: 5000, promise: "2027-01-06" },
        { days: -5, plan: 7, value: 4000 },
      ],
    },
    {
      id: 2,
      name: "Б",
      late: 2000,
      events: [{ days: -2, plan: 3, value: 2000, promise: "2027-01-03" }],
    },
  ];
  const list = store.promises(rows);
  assert.deepEqual(
    list.map((x) => [x.person.id, x.value, x.parts[0].plan]),
    [
      [2, 2000, 3],
      [1, 5000, 4],
    ],
  );
  assert.equal(store.arrears(rows)[0].value, 9000);
  assert.equal(
    store.promisedLabel("2027-01-06", "2027-01-06"),
    "Обещано сегодня",
  );
  assert.match(store.promisedLabel("2027-01-03", "2027-01-06"), /прошёл/);
  const clients = [
    { name: "Активный", count: 1, remaining: 500 },
    { name: "Закрытый", count: 1, remaining: 0 },
    { name: "Новый", count: 0, remaining: 0 },
  ];
  assert.deepEqual(store.visible(clients, "", "closed"), [clients[1]]);
});

test("Демонстрация пересчитывает остатки после исправления и не теряет обещание при частичном взносе", async () => {
  const { changeDemo } = await import("../mobile/schedule.mjs");
  const plan = demoPlan(true);
  const due = changeDemo(plan, "promise", { date: "2026-12-15" });
  const paid = changeDemo(due, "pay", { value: 2000 });
  assert.equal(paid.late, 10000);
  assert.equal(paid.promise, "2026-12-15");
  const row = paid.payments[0];
  const fixed = changeDemo(paid, "correct", {
    payment: row.id,
    value: 3000,
    reason: "Ошибка",
  });
  assert.equal(fixed.remaining, 27000);
  assert.equal(fixed.late, 9000);
  assert.equal(fixed.payments[0].correction.previous, 2000);
  assert.equal(changeDemo(fixed, "pay", { value: 9000 }).promise, null);
  assert.equal(
    changeDemo(fixed, "terms", {
      total: 75000,
      deposit: 15000,
      months: 10,
      first: plan.first,
    }).remaining,
    27000,
  );
});

test("Календарь на 30 дней выделяет выбранную дату, не смешивает клиентов и учитывает частичные взносы", () => {
  const one = customer(1, [
    single(1, day),
    single(2, "2027-01-01", 30),
    single(3, "2027-01-01", 50),
  ]);
  const two = customer(2, [single(4, "2027-01-01"), single(5, "2027-01-28")]);
  const slice = ledger.agenda([one, two], 30, "2027-01-01");
  assert.equal(slice.total, 180);
  assert.deepEqual(
    slice.items.map((x) => x.value),
    [80, 100],
  );
  assert.equal(ledger.agenda([one, two], 30, "2027-01-02").items.length, 0);
  const days = ledger.calendar(day, 30, ledger.agenda([one, two], 30).items);
  assert.equal(days.length, 30);
  assert.equal(days[3].date, "2027-01-01");
  assert.equal(days[3].count, 3);
  assert.equal(days[4].count, 0);
  assert.equal(days.at(-1).date, "2027-01-27");
});

test("Cal поверх Liquid Glass сохраняет контраст сумм, статусов и состояний кнопок", async () => {
  const {
    palette: c,
    radius,
    actionColors,
  } = await import("../mobile/theme.mjs");
  const luminance = (hex) => {
    const channels = hex
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  };
  const readable = (ink, bg) => {
    const [low, high] = [luminance(ink), luminance(bg)].sort((a, b) => a - b);
    assert.ok((high + 0.05) / (low + 0.05) >= 4.5, ink + " on " + bg);
  };
  assert.equal(c.canvas, "#ffffff");
  assert.equal(c.secondary, "#f5f5f5");
  assert.equal(radius.control, 8);
  assert.equal(radius.card, 12);
  assert.equal(actionColors(true, false, false).backgroundColor, "#111111");
  assert.equal(actionColors(true, true, false).backgroundColor, "#242424");
  for (const bg of [c.canvas, c.secondary, c.soft])
    for (const ink of [c.ink, c.body, c.dim, c.positive, c.negative, c.accent])
      readable(ink, bg);
  for (const primary of [true, false]) {
    for (const pressed of [true, false]) {
      const { color, backgroundColor } = actionColors(primary, pressed, false);
      readable(color, backgroundColor);
      assert.deepEqual(
        actionColors(primary, pressed, true),
        actionColors(primary, false, true),
      );
    }
    const disabled = actionColors(primary, false, true);
    readable(disabled.color, disabled.backgroundColor);
  }
});

test("План дня, оплаченная часть и поступления не смешиваются с просрочкой и авансом", async () => {
  const { daybook, shopDay } = await import("../mobile/daybook.mjs");
  const today = "2026-12-13";
  const loan = {
    id: 1,
    first: today,
    total: 35000,
    deposit: 5000,
    months: 6,
    remaining: 28000,
    created: today,
    payments: [
      { initial: true, value: 5000, created: today },
      { value: 2000, created: today },
    ],
  };
  const old = {
    id: 2,
    first: "2026-11-10",
    total: 4000,
    months: 1,
    remaining: 1000,
    payments: [{ value: 3000, created: today, paidOn: "2026-12-11" }],
  };
  const paid = {
    id: 3,
    first: today,
    total: 1500,
    months: 1,
    remaining: 0,
    payments: [{ value: 1500, created: "2026-12-12" }],
  };
  const row = {
    ...ledger.statement([loan, old, paid], today),
    ...daybook([loan, old, paid], today),
  };
  const day = shopDay([row]);
  assert.deepEqual(day, {
    planned: 6500,
    covered: 3500,
    left: 3000,
    received: 7000,
  });
  assert.equal(row.late, 1000);
  assert.equal(row.accounts.length, 3);
  assert.equal(row.accounts.find((p) => p.id === 3).remaining, 0);
  assert.equal(shopDay([{ today: 10 }]), null);
  assert.deepEqual(shopDay([]), {
    planned: 0,
    covered: 0,
    left: 0,
    received: 0,
  });
});

test("Рассрочки выбираются отдельно по номеру, имени, товару и состоянию", async () => {
  const { agreements, daybook } = await import("../mobile/daybook.mjs");
  const today = "2026-12-13";
  const people = [
    {
      id: 11,
      name: "Пётр Орлов",
      phone: "79000000000",
      ...daybook(
        [
          {
            id: 101,
            first: "2026-11-12",
            months: 2,
            total: 12000,
            remaining: 6000,
            product: "Ноутбук",
          },
          { id: 102, first: today, months: 1, total: 12000, remaining: 0 },
          {
            id: 105,
            first: "2027-02-18",
            months: 3,
            total: 3000,
            remaining: 3000,
          },
        ],
        today,
      ),
    },
  ];
  const ids = (q, f) => agreements(people, q, f).map((x) => x.plan.id);
  assert.deepEqual(ids("№ 102", "all"), [102]);
  assert.deepEqual(ids("орлов петр", "late"), [101]);
  assert.deepEqual(ids("ноут", "open"), [101]);
  assert.deepEqual(ids("", "closed"), [102]);
  assert.deepEqual(ids("", "open"), [101, 105]);
});

test("Задачи группируют обещания одного клиента и сохраняют номера рассрочек", async () => {
  const { groupedPromises } = await import("../mobile/daybook.mjs");
  const rows = [
    {
      id: 12,
      name: "Тест",
      late: 9000,
      events: [
        {
          days: -2,
          date: "2026-12-11",
          value: 3000,
          plan: 1,
          promise: "2026-12-14",
        },
        {
          days: -5,
          date: "2026-12-08",
          value: 4000,
          plan: 2,
          promise: "2026-12-13",
        },
        { days: -3, date: "2026-12-10", value: 2000, plan: 3 },
      ],
    },
  ];
  const items = groupedPromises(rows);
  assert.equal(items.length, 1);
  assert.equal(items[0].value, 7000);
  assert.deepEqual(
    items[0].parts.map((p) => p.plan),
    [2, 1],
  );
  assert.equal(items[0].promise, "2026-12-13");
  assert.equal(groupedPromises(rows, "2026-12-13")[0].value, 4000);
  assert.deepEqual(groupedPromises(rows, "2026-12-12"), []);
  assert.equal(rows[0].late, 9000);
});

test("Быстрый расчёт из PDF сравнивает сроки, сохраняет рубли и не создаёт запись", async () => {
  const { quote } = await import("../mobile/daybook.mjs");
  assert.deepEqual(quote("35 000", "5000", "6"), {
    months: 6,
    remaining: 30000,
    low: 5000,
    high: 5000,
  });
  assert.deepEqual(quote("100", "0", "3"), {
    months: 3,
    remaining: 100,
    low: 33,
    high: 34,
  });
  for (const args of [
    ["0", "", "6"],
    ["300", "300", "6"],
    ["300", "-10", "6"],
    ["300", "", "121"],
    ["3", "0", "6"],
    ["300", "", "0"],
  ])
    assert.equal(quote(...args), null);
});
