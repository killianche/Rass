// A JS readiness file can precede the first composited frame on a cold simulator.
// These light previews all have dark text above the central loading indicator.
function hasContent({ data, width, height }) {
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
  if (!hasContent(PNG.sync.read(readFileSync(process.argv[2])))) process.exitCode = 1;
}
