const test = require("node:test");
const assert = require("node:assert/strict");
const { hasContent } = require("./preview-ready.cjs");

test("Preview ignores the status bar, home indicator and small loading spinner", () => {
  const shot = { width: 320, height: 680, data: Buffer.alloc(320 * 680 * 4, 248) };
  const ink = (x, y, w, h) => {
    for (let row = y; row < y + h; row++) {
      const start = (row * shot.width + x) * 4;
      shot.data.fill(20, start, start + 4 * w);
    }
  };
  ink(100, 10, 120, 22);
  ink(100, 668, 120, 5);
  ink(150, 330, 20, 20);
  assert.equal(hasContent(shot), false);
  ink(16, 105, 120, 8);
  ink(16, 188, 86, 10);
  assert.equal(hasContent(shot), true);
});

test("a conflict sheet needs both a dimmed backdrop and visible content", () => {
  const image = { width: 100, height: 200, data: Buffer.alloc(100 * 200 * 4) };
  function fill(start, end, pixel) {
    image.data.fill(Buffer.from([...pixel, 255]), 400 * start, 400 * end);
  }
  fill(0, 200, [250, 248, 242]);
  fill(60, 61, [21, 19, 12]);
  assert.equal(hasContent(image, "conflict3"), true);
  assert.equal(hasContent(image, "conflict1"), false);
  fill(0, 200, [0, 84, 104]);
  assert.equal(hasContent(image, "conflict2"), false);
  fill(0, 95, [163, 161, 156]);
  fill(95, 200, [250, 248, 242]);
  fill(110, 112, [25, 21, 14]);
  assert.equal(hasContent(image, "conflict2"), true);
});
