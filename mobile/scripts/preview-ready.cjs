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
module.exports = { hasContent };

if (require.main === module) {
  const { readFileSync } = require("node:fs");
  const { PNG } = require("pngjs");
  if (!hasContent(PNG.sync.read(readFileSync(process.argv[2])), process.argv[3])) process.exitCode = 1;
}
