const { test, assert, load, Snug, PARTS, shape, near, make, bad, rod, BOXES, closed } = require("./help.js");

test("every part alone gives one closed box and one closed lid, and it fits", async () => {
  const M = await load(); for (const id of Object.keys(PARTS)) for (let turn = 0; turn < 4; turn++) for (const on of PARTS[id].on) {
    const d = make({ part: id, turn, on }), m = Snug.build(d, M), name = `${id} ${on} ${turn}`; assert.equal(m.tray.status(), "NoError", name); assert.equal(m.tray.decompose().length, 1, name + " box"); assert.equal(m.lid.decompose().length, 1, name + " lid"); assert.ok(closed(Snug.stl(m.tray)) && closed(Snug.stl(m.lid, true)), name + " closed"); assert.deepEqual(Snug.check(d, m).filter((c) => c.level === "bad"), [], name);
  }
});
test("mixed boxes: after tidy nothing is in the same place, nothing touches a wall, and all pieces are closed", async () => {
  const M = await load(); for (const list of BOXES) { const d = Snug.tidy(make(...list)), m = Snug.build(d, M); assert.deepEqual(Snug.check(d, m).filter((c) => c.level === "bad").map((c) => c.text), [], list.map((x) => x.part || x).join()); assert.ok(closed(Snug.stl(m.tray)) && closed(Snug.stl(m.lid)), "closed"); assert.equal(m.tray.decompose().length, 1); assert.equal(m.lid.decompose().length, 1); }
});
