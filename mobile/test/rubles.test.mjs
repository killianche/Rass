import assert from "node:assert/strict";
import test from "node:test";
import { rubles } from "../src/rubles.mjs";

test("Ввод в рублях • цифры и группы разрядов", () => {
  for (const sep of [" ", "\u00a0", "\u202f"]) {
    assert.equal(rubles(["1", "234", "567"].join(sep)), 1234567);
  }
  for (const n of [0, 1, 1000, 2000000000]) {
    assert.equal(rubles(n), n);
    assert.equal(rubles(String(n)), n);
  }
});
test("Ввод в рублях • несколько ячеек и нецелые суммы запрещены", () => {
  for (const text of [
    "",
    null,
    "1\n000",
    "1\r000",
    "1\r\n000",
    "1\t000",
    "1\u2028000",
    "1\u2029000",
    "1 00",
    "10 0000",
    "1234 567",
    "1  000",
    "1,00",
    "1.5",
    "1e3",
    "−1",
    "-1",
    "+1",
    "9007199254740992",
    "0".repeat(150) + "1",
  ]) {
    assert.ok(Number.isNaN(rubles(text)), JSON.stringify(text));
  }
});
