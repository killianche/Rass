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
