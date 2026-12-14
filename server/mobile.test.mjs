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
