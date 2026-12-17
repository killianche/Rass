// A JS readiness file can precede the first composited frame on a cold simulator.
// These light previews all have dark text above the central loading indicator.
function hasContent({ data, width, height }, page = "") {
  if (/^conflict[12468]$/.test(page)) {
    // On a cold launch both the home screen and an uncovered form can have
    // plenty of text. Require a neutral dimmed backdrop above a light sheet.
    const margin = (y) => {
      const k = 4 * (Math.floor(height * y) * width + Math.floor(width * 0.025));
      return [data[k], data[k + 1], data[k + 2]];
    };
    const top = margin(0.11);
    if (Math.max(...top) - Math.min(...top) > 22 ||
        top.some((v) => v < 110 || v > 210) ||
        margin(0.85).some((v) => v < 225)) return false;
    let letters = 0;
    for (let i = Math.floor(height * 0.5) * width * 4; i < data.length; i += 4)
      if (data[i] + data[i + 1] + data[i + 2] < 330) letters++;
    return letters > width * height * 0.004;
  }
  const first = Math.ceil(height * 0.12);
  const end = Math.floor(height * 0.42);
  let ink = 0;
  for (let i = first * width * 4; i < end * width * 4; i += 4) {
    if (data[i] + data[i + 1] + data[i + 2] < 430) ink++;
  }
  return ink > (end - first) * width * 0.002;
}
// A clipped product button can still appear in the iOS accessibility tree.
// Measure the wide unselected portion of the four-segment track in the
// fixed light simulator fixture. The selected segment can move independently.
function stripTop({ width, height, data }) {
  const band = Math.ceil(height * 0.008);
  let run = 0;
  for (let y = Math.floor(height * 0.1); y < height * 0.47; y++) {
    let pixels = 0;
    for (let i = y * width * 4; i < (y + 1) * width * 4; i += 4) {
      if (Math.abs(data[i] - 238) <= 4 &&
          Math.abs(data[i + 1] - 235) <= 4 &&
          Math.abs(data[i + 2] - 227) <= 4) pixels++;
    }
    run = pixels > width * 0.45 ? run + 1 : 0;
    if (run === band) return y - band + 1;
  }
  throw Error("Deal tab strip missing");
}
function checkDealTabs(...frames) {
  const positions = frames.map(stripTop);
  const [top, pinned, graph, restored] = positions;
  const { height } = frames[0];
  if (top - pinned < height * 0.1) throw Error("Deal tabs did not lift");
  if (Math.abs(graph - pinned) > height * 0.005 ||
      Math.abs(restored - top) > height * 0.005)
    throw Error("Unexpected deal tab position " + positions.join(", "));
  return positions;
}
module.exports = { hasContent, checkDealTabs };

if (require.main === module) {
  const { readFileSync } = require("node:fs");
  const { PNG } = require("pngjs");
  const read = path => PNG.sync.read(readFileSync(path));
  if (process.argv[2] === "--deal-tabs") {
    console.log("Deal tabs (px)", checkDealTabs(...process.argv.slice(3).map(read)));
  } else if (!hasContent(read(process.argv[2]), process.argv[3])) process.exitCode = 1;
}
