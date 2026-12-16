import { test } from "node:test";
import assert from "node:assert/strict";
import {
  priceInKopecks,
  splitKopecks,
  decimalHundredths,
  localDay,
  scheduledBalance,
} from "../src/policy05.mjs";
import { dayAfterMonths } from "../src/store.mjs";
test("05 • контрольные примеры цены, дробного количества, последнего платежа и запрета переплаты", () => {
  const phone = priceInKopecks({
    unit: 6000000,
    quantity: 100,
    deposit: 1200000,
    rate: 1500,
    months: 6,
  });
  assert.deepEqual(phone, {
    base: 6000000,
    markup: 720000,
    total: 6720000,
    due: 5520000,
    parts: Array(6).fill(920000),
  });
  const service = priceInKopecks({
    unit: 120000,
    quantity: decimalHundredths("12,50"),
    deposit: 300000,
    rate: 1000,
    months: 4,
  });
  assert.equal(service.total, 1620000);
  assert.deepEqual(service.parts, [330000, 330000, 330000, 330000]);
  assert.deepEqual(splitKopecks(1000000, 3), [333333, 333333, 333334]);
  assert.deepEqual(splitKopecks(100, 6), [16, 16, 16, 16, 16, 20]);
  assert.throws(() => splitKopecks(1, 2));
  assert.throws(() => splitKopecks(1000, 37));
  assert.throws(() =>
    priceInKopecks({
      unit: 300,
      quantity: 100,
      deposit: 300,
      rate: 0,
      months: 1,
    }),
  );
  for (const v of ["1.222", "5e2", "-0,2", "", 0.12, "999999999999999999"])
    assert.throws(() => decimalHundredths(v));
  assert.equal(
    priceInKopecks({ unit: 1, quantity: 50, deposit: 0, rate: 5000, months: 1 })
      .total,
    2,
  );
  assert.throws(() =>
    priceInKopecks({
      unit: Number.MAX_SAFE_INTEGER,
      quantity: 110,
      deposit: 0,
      rate: 10000,
      months: 1,
    }),
  );
});
test("05 • 10 000 воспроизводимых расчётов с независимой проверкой деления и округления", () => {
  let seed = 1605;
  const next = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % n;
  };
  for (let i = 0; i < 10000; i++) {
    const unit = 10000 + next(400000000),
      quantity = 1 + next(9999900),
      rate = next(10001),
      months = 1 + next(36);
    const b = Math.floor((unit * quantity + 50) / 100);
    const deposit = next(Math.min(b - months + 1, 4000000000));
    const p = priceInKopecks({ unit, quantity, deposit, rate, months });
    const rest = b - deposit;
    const markup =
      Math.floor(rest / 10000) * rate +
      Math.floor(((rest % 10000) * rate + 5000) / 10000);
    assert.equal(p.base, b);
    assert.equal(p.markup, markup);
    assert.equal(p.parts.length, months);
    assert(p.parts.every((v) => v > 0));
    assert.equal(deposit + p.parts.reduce((x, y) => x + y), b + markup);
    assert(p.parts.slice(0, -1).every((v) => v === Math.floor(p.due / months)));
  }
});
test("05 • местная полночь, просрочка, погашение и 32 дня задержки", () => {
  assert.equal(localDay("2026-12-16T21:00:00Z", "Europe/Moscow"), "2026-12-17");
  assert.equal(localDay("2026-12-16T20:59:59Z", "Europe/Moscow"), "2026-12-16");
  assert.equal(
    localDay("2026-12-16T21:00:00Z", "Asia/Yekaterinburg"),
    "2026-12-17",
  );
  assert.equal(
    localDay("2026-12-16T21:00:00Z", "America/Los_Angeles"),
    "2026-12-16",
  );
  const schedule = [0, 1, 2].map((i) => ({
    date: dayAfterMonths("2026-12-10", i),
    value: 500000,
  }));
  for (const [sum, debt, late] of [
    [0, 15000, 5000],
    [2000, 13000, 3000],
    [5000, 10000, 0],
    [7000, 8000, 0],
    [15000, 0, 0],
  ]) {
    const s = scheduledBalance(schedule, sum * 100, "2026-12-16");
    assert.equal(s.rest, debt * 100);
    assert.equal(s.late, late * 100);
  }
  assert.throws(() => scheduledBalance(schedule, 1500001, "2026-12-16"));
  const s = scheduledBalance(schedule, 200000, "2027-01-11");
  assert.deepEqual([s.days, s.count, s.late], [32, 2, 800000]);
  assert.equal(scheduledBalance(schedule, 0, "2026-12-10").late, 0);
  assert.throws(() =>
    scheduledBalance([schedule[0], schedule[0]], 0, "2026-12-10"),
  );
});
