// Small helpers for the tests.
const test = require("node:test"), assert = require("node:assert"), load = require("./load.js"), Snug = require("../code/box.js"), { PARTS, shape } = require("../code/parts.js");
const near = (a, b, e = 0.02, t = "") => assert.ok(Math.abs(a - b) <= e, `${t} ${a} is not ${b}`), make = (...items) => Snug.clean({ items: items.map((i) => ({ mine: true, ...(typeof i === "string" ? { part: i } : i) })) });
const bad = (d, M) => Snug.check(d, Snug.build(d, M)).filter((c) => c.level === "bad").map((c) => c.text), rod = (M, d, x, y, z0, z1) => M.Manifold.cylinder(z1 - z0, d / 2, d / 2, 32).translate([x, y, z0]);
const BOXES = [["uno", "hc", "nine", "led"], ["nano", "mpu", "oled", "button", "cable"], ["pico", "tof", "driver"], ["pi", "oled", "led", "cable"], ["nano", "hc", { part: "tof", on: "left" }, "nine", "button"], ["uno", "mpu", "driver", { part: "hc", on: "right" }, "cable"], ["own", "own", "pico", "oled"], ["uno", "nano", "pico"]];
function closed(buffer) {                                    // every edge of a printable solid is used exactly two times, once in each direction
  const v = new DataView(buffer), n = v.getUint32(80, true), edges = new Map(), key = (o) => [0, 4, 8].map((k) => v.getFloat32(o + k, true).toFixed(4)).join();
  for (let i = 0; i < n; i++) { const p = [12, 24, 36].map((k) => key(84 + 50 * i + k)); for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { if (p[a] === p[b]) continue; const f = p[a] + "|" + p[b], r = p[b] + "|" + p[a]; edges.get(r) > 0 ? edges.set(r, edges.get(r) - 1) : edges.set(f, (edges.get(f) || 0) + 1); } }
  return n > 10 && [...edges.values()].every((x) => x === 0);
}
module.exports = { test, assert, load, Snug, PARTS, shape, near, make, bad, rod, BOXES, closed };
