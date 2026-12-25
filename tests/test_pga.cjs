// Run after python -m scripts.build_site. No npm dependencies.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../site/detail.js"), "utf8");
const create = vm.runInNewContext(source + "\ncreatePgaField");
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, "../dist/index.html"), "utf8");
const { detail } = JSON.parse(html.split('id="payload">')[1].split("</script>")[0]);
const field = create(detail);
const close = (a, b, tolerance = 1e-10) => assert.ok(Math.abs(a - b) < tolerance, a + " != " + b);

// Independent PROJ WGS84 to LAEA forward projection, scaled to the original SVG.
for (const [lon, lat, x, y] of [
  [28.97, 41.01, 288.27867416053414, 262.7412133029665],
  [43.331, 38.5, 1266.789471018782, 471.2498705687319],
  [32.856, 39.928, 545.2357667376723, 369.8606151674736],
]) {
  const [a, b] = field.project(lon, lat);
  close(a, x, 1e-6);
  close(b, y, 1e-6);
  const coords = field.unproject(x, y);
  close(coords[0], lon, 1e-8);
  close(coords[1], lat, 1e-8);
}

let nodes = 0,
  midpoints = 0,
  masked = 0;
for (let i = 0; i < detail.values.length; i++) {
  const item = field.node(i);
  if (item) {
    const coords = field.unproject(...field.project(item.lon, item.lat));
    const result = field.sample(...coords);
    assert.equal(result.kind, "node");
    assert.equal(result.key, i);
    assert.equal(result.value, detail.values[i]);
    nodes++;
  }
  const x = i % detail.nx,
    y = Math.floor(i / detail.nx);
  if (x === detail.nx - 1 || y === detail.ny - 1) continue;
  const corners = [i, i + 1, i + detail.nx, i + detail.nx + 1].map((k) => detail.values[k]);
  const middle = field.sample(detail.x0 + (x + 0.5) / 10, detail.y0 + (y + 0.5) / 10);
  if (corners.some((v) => v === null)) {
    assert.equal(middle.kind, "missing");
    assert.ok(Number.isNaN(middle.value));
    masked++;
  } else {
    assert.equal(middle.kind, "estimate");
    close(middle.value, corners.reduce((a, b) => a + b) / 4);
    midpoints++;
  }
}
assert.equal(nodes, 10680);
assert.equal(midpoints + masked, (detail.nx - 1) * (detail.ny - 1));
assert.ok(midpoints > 8000 && masked > 0);
const grid = { origin: detail.origin, x0: 30, y0: 40, nx: 2, ny: 2 };
const small = create({ ...grid, values: [0.1, 0.2, 0.3, 0.6] });
close(small.sample(30.025, 40.075).value, 0.3125);
close(small.sample(30.025, 40.075, true).value, 0.3);
assert.equal(small.sample(29.999, 40.075).kind, "missing");
const edge = create({ ...grid, values: [0.1, 0.2, 0.3, null] });
close(edge.sample(30.05, 40).value, 0.15);
close(edge.sample(30, 40.05).value, 0.2);
assert.equal(edge.sample(30.05, 40.05).kind, "missing");
console.log({ nodes, midpoints, masked });
