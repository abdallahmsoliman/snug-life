// The box maker. It puts the parts in a box that is just big enough, makes the printed pieces, and checks if everything fits.
// The inside corner of the box, left, front and bottom, is 0, 0, 0. x goes right, y goes back, z goes up.
(function (root) {
  const { PARTS, shape } = typeof module !== "undefined" ? require("./parts.js") : root.Parts;
  const SET = { wall: 2, floor: 2, gap: 0.25, room: [0, 0, 0], air: false, bed: 220 }, LIMIT = { wall: [1.2, 5], floor: [1.2, 5], gap: [0.05, 0.8], bed: [80, 500] };
  const num = (v, a, b, d) => (Number.isFinite(+v) && v !== "" && v != null ? Math.min(b, Math.max(a, +v)) : d), SIDES = ["front", "right", "back", "left"], turn = (side, n) => SIDES[(SIDES.indexOf(side) + n) % 4];
  function clean(d) {
    const s = d?.set || {}, set = { ...Object.fromEntries(Object.entries(LIMIT).map(([k, [a, b]]) => [k, num(s[k], a, b, SET[k])])), air: s.air === true, room: [0, 1, 2].map((i) => num(s.room?.[i], 0, 150, 0)) }, ids = new Set();
    const items = (Array.isArray(d?.items) ? d.items : []).slice(0, 40).filter((i) => i && Object.hasOwn(PARTS, i.part)).map((i) => { let id = String(i.id ?? "").replace(/[^\w-]/g, "").slice(0, 20); while (!id || ids.has(id)) id = Math.random().toString(36).slice(2, 8); ids.add(id); const p = PARTS[i.part]; return { id, part: i.part, x: num(i.x, -500, 500, 0), y: num(i.y, -500, 500, 0), up: num(i.up, 0, 150, 0), turn: ((Math.round(num(i.turn, -99, 99, 0)) % 4) + 4) % 4, on: p.on.includes(i.on) ? i.on : p.on[0], mine: i.mine === true, sizes: Object.fromEntries(p.sizes.filter((z) => i.sizes?.[z.key] != null).map((z) => [z.key, num(i.sizes[z.key], z.min, z.max, z.value)])) }; });
    return { name: String(d?.name ?? "").slice(0, 60) || "My box", set, items };
  }

  // Where is a point of the part in the box? Three directions and a place.
  const SPIN = [[[1, 0], [0, 1]], [[0, 1], [-1, 0]], [[-1, 0], [0, -1]], [[0, -1], [1, 0]]];
  const FACE = { floor: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], lid: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], front: [[1, 0, 0], [0, 0, 1], [0, -1, 0]], back: [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], left: [[0, -1, 0], [0, 0, 1], [-1, 0, 0]], right: [[0, 1, 0], [0, 0, 1], [1, 0, 0]] };
  function axes(item) { const [a, b] = SPIN[item.turn], [X, Y, Z] = FACE[item.on], mix = (v) => X.map((_, i) => X[i] * v[0] + Y[i] * v[1]); return [mix(a), mix(b), Z]; }
  const at = (m, x, y, z) => [0, 1, 2].map((i) => m.a[0][i] * x + m.a[1][i] * y + m.a[2][i] * z + m.t[i]);
  const bounds = (m, s) => { const [w, l] = s.d ? [s.d, s.d] : [s.w, s.l], p = at(m, s.x - w / 2, s.y - l / 2, s.z), q = at(m, s.x + w / 2, s.y + l / 2, s.z + s.h); return [0, 1, 2].map((i) => [Math.min(p[i], q[i]), Math.max(p[i], q[i])]); };
  const merge = (list) => [0, 1, 2].map((i) => [Math.min(...list.map((b) => b[i][0])), Math.max(...list.map((b) => b[i][1]))]), touch = (a, b, g = 0) => [0, 1, 2].every((i) => a[i][0] < b[i][1] + g && b[i][0] < a[i][1] + g);
  const board = (s) => ({ x: 0, y: 0, z: -s.t, w: s.w, l: s.l, h: s.t, kind: "board" });
  // A socket as a solid: 2 mm on the board, and the piece that stands out.
  function socket(s, p, more = 0, w = p.w, h = p.h) { const side = { left: [-1, 0], right: [1, 0], front: [0, -1], back: [0, 1] }[p.edge], half = side[0] ? s.w / 2 : s.l / 2, long = p.out + 2 + more, mid = half - 2 + long / 2, z = p.z + (p.h - h) / 2; return side[0] ? { x: side[0] * mid, y: p.at, z, w: long, l: w, h, kind: "metal" } : { x: p.at, y: side[1] * mid, z, w, l: long, h, kind: "metal" }; }
  const real = (s) => [board(s), ...s.solids, ...s.pins, ...s.ports.filter((p) => p.out > 0).map((p) => socket(s, p))];                       // what is really there
  const free = (s) => s.ports.filter((p) => p.inside).map((p) => ({ ...socket(s, p, p.inside, p.w + 1, p.h + 1), kind: "free" }));      // room for a plug that stays inside
  const thick = (s) => s.front + s.t + s.under, tall = (s, i) => (i.turn % 2 ? s.w : s.l), wide = (s, i) => (i.turn % 2 ? s.l : s.w), RAIL = 1.8;
  // The longest screw from the shop that does not reach the end of the hole.
  const long = (deep) => [4, 5, 6, 8, 10, 12, 16, 20].filter((n) => n <= deep - 0.2).at(-1) ?? 4;
  const post = (h) => (h.d >= 3 ? { pilot: 2.5, screw: "M3" } : h.d >= 2.6 ? { pilot: 2.1, screw: "M2.5" } : h.d >= 2 ? { pilot: 1.6, screw: "M2" } : null), way = (s) => s.hold || (s.holes.length && s.holes.every(post) ? "posts" : "frame");

  // The size of the box comes from the parts. It hugs them.
  function layout(design) {
    const { set } = design, all = design.items.map((item) => ({ item, part: PARTS[item.part], s: shape(item) })), flat = all.filter((o) => o.item.on === "floor"), wall = (side) => all.filter((o) => o.item.on === side), lid = wall("lid");
    for (const o of flat) { o.stand = o.s.hold === "pocket" && !o.s.under ? 0 : Math.max(2.5, o.s.under + 0.8); o.m = { a: axes(o.item), t: [o.item.x, o.item.y, o.stand + o.s.t] }; o.b = merge([...real(o.s).slice(0, 1 + o.s.solids.length + o.s.pins.length), ...free(o.s)].map((q) => bounds(o.m, q))); o.core = o.b.map((b, i) => [b[0] - o.m.t[i], b[1] - o.m.t[i]]); }
    for (const o of all.filter((q) => !["floor", "lid"].includes(q.item.on))) { const m = { a: axes(o.item), t: [0, 0, 0] }; o.q = merge([...real(o.s), ...free(o.s)].map((x) => bounds(m, x))); }
    const span = (o) => { const k = o.item.on === "left" || o.item.on === "right" ? 1 : 0, c = k ? o.item.y : o.item.x, h = wide(o.s, o.item) / 2 + (o.part.hole ? 1 : RAIL + 0.8); return [c + Math.min(-h, o.q[k][0] - 0.8), c + Math.max(h, o.q[k][1] + 0.8)]; };
    const need = (side, o) => { const k = side === "left" || side === "right" ? 1 : 0; return Math.max(0.6, ...wall(side).filter((w) => { const [a, b] = span(w); return a < o.b[k][1] + 1 && b > o.b[k][0] - 1; }).map((w) => thick(w.s) + 2.5)); };
    const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity], grow = (k, a, b) => { lo[k] = Math.min(lo[k], a); hi[k] = Math.max(hi[k], b); };
    for (const o of flat) { grow(0, o.b[0][0] - need("left", o), o.b[0][1] + need("right", o)); grow(1, o.b[1][0] - need("front", o), o.b[1][1] + need("back", o)); }
    for (const o of [...wall("front"), ...wall("back")]) grow(0, ...span(o)); for (const o of [...wall("left"), ...wall("right")]) grow(1, ...span(o));
    for (const o of lid) { const w = wide(o.s, o.item) / 2 + 2, l = tall(o.s, o.item) / 2 + 2; const m = { a: axes(o.item), t: [o.item.x, o.item.y, 0] }, q = merge([...real(o.s), ...free(o.s)].map((x) => bounds(m, x))); o.deep = -q[2][0] + o.s.front; grow(0, Math.min(o.item.x - w, q[0][0] - 1), Math.max(o.item.x + w, q[0][1] + 1)); grow(1, Math.min(o.item.y - l, q[1][0] - 1), Math.max(o.item.y + l, q[1][1] + 1)); }
    for (const k of [0, 1]) { if (!Number.isFinite(lo[k])) (lo[k] = -15), (hi[k] = 15); const deep = (side) => Math.max(0, ...wall(side).map((o) => thick(o.s))), least = Math.max(20, deep(k ? "front" : "left") + deep(k ? "back" : "right") + 3); if (hi[k] - lo[k] < least) { const c = (lo[k] + hi[k]) / 2; lo[k] = c - least / 2; hi[k] = c + least / 2; } lo[k] -= set.room[k] / 2; hi[k] += set.room[k] / 2; }
    const W = hi[0] - lo[0], L = hi[1] - lo[1]; for (const o of flat) { o.m.t[0] -= lo[0]; o.m.t[1] -= lo[1]; }
    for (const o of all.filter((q) => !["floor", "lid"].includes(q.item.on))) { const u = o.item.on === "front" || o.item.on === "back" ? o.item.x - lo[0] : o.item.y - lo[1], v = 2 - o.q[2][0] + o.item.up, f = o.s.front; o.v = v; o.m = { a: axes(o.item), t: { front: [u, f, v], back: [u, L - f, v], left: [f, u, v], right: [W - f, u, v] }[o.item.on] }; }
    const box = (o) => merge([...real(o.s), ...free(o.s)].map((q) => bounds(o.m, q))); for (const o of all) if (o.m) o.b = box(o);
    let H = Math.max(12, ...all.filter((o) => o.m && o.item.on !== "lid").map((o) => (o.item.on === "floor" ? Math.max(o.b[2][1], ...o.s.ports.filter((p) => !p.inside).map((p) => o.stand + o.s.t + p.z + p.h + 1.6)) : Math.max(o.b[2][1], o.v + tall(o.s, o.item) / 2)) + 1.2));
    for (const o of lid) { const x = o.item.x - lo[0], y = o.item.y - lo[1], w = wide(o.s, o.item) / 2 + 2, l = tall(o.s, o.item) / 2 + 2; for (const q of all) if (q.item.on !== "lid" && q.b[0][0] < x + w && q.b[0][1] > x - w && q.b[1][0] < y + l && q.b[1][1] > y - l) H = Math.max(H, Math.min(q.b[2][1], 400) + Math.max(o.deep, thick(o.s)) + 1); H = Math.max(H, Math.max(o.deep, thick(o.s)) + 2); }
    H += set.room[2]; for (const o of lid) { o.m = { a: axes(o.item), t: [o.item.x - lo[0], o.item.y - lo[1], H - o.s.front] }; o.b = box(o); }
    return { W, L, H, lo, all, set };
  }

  // Every socket and every window needs an opening in a wall or in the lid.
  function openings(box) {
    const { W, L, set } = box, out = [], c = set.gap + 0.25, plane = { left: [0, 0, -1], right: [0, W, 1], front: [1, 0, -1], back: [1, L, 1] };
    for (const o of box.all) {
      if (o.item.on === "floor") for (const p of o.s.ports.filter((q) => !q.inside)) {
        const side = turn(p.edge, o.item.turn), [k, wall, sign] = plane[side], b = bounds(o.m, socket(o.s, p)), face = sign > 0 ? b[k][1] : b[k][0], away = (wall - face) * sign, through = away <= -set.wall + 0.3, u = 1 - k, mid = (b[u][0] + b[u][1]) / 2, up = (b[2][0] + b[2][1]) / 2, [w, h] = through ? [p.w, p.h] : p.plug;
        out.push({ o, port: p, side, away, through, u: mid, v: Math.max(h / 2 + c + 0.2, up), w: w + 2 * c, h: h + 2 * c });
      }
      else for (const q of o.s.windows) { const [x, y, z] = at(o.m, q.x, q.y, 0), side = o.item.on, k = side === "left" || side === "right" ? y : x, flip = o.item.turn % 2; out.push({ o, window: q, side, away: 0, through: true, u: side === "lid" ? x : k, v: side === "lid" ? y : z, ...(q.d ? { d: q.d + 2 * c } : { w: (flip ? q.l : q.w) + 2 * c, h: (flip ? q.w : q.l) + 2 * c }) }); }
    }
    // Something that stands in the wall must come in from above. So its opening goes up to the lid, and the lid closes it.
    for (const h of out) { h.open = h.side !== "lid" && (h.port ? h.away < 0 : !h.o.part.hole && h.o.s.solids.some((q) => q.z + q.h > h.o.s.front + 0.01)); h.top = h.open ? box.H : h.v + (h.d || h.h) / 2; h.low = h.v - (h.d || h.h) / 2; }
    return out;
  }

  const crossing = (a, b, g = 1) => a.side === b.side && Math.abs(a.u - b.u) < ((a.d || a.w) + (b.d || b.w)) / 2 + g && a.low < b.top + g && b.low < a.top + g;
  // Manifold does not clean up by itself. So every solid that we make goes in a list, and at the end only the finished pieces stay.
  let made = null; const watched = new WeakSet();
  function watch({ Manifold }) {
    if (watched.has(Manifold)) return; watched.add(Manifold); const first = Manifold.cube([1, 1, 1]), real = Object.getPrototypeOf(first); first.delete(); const keep = (r) => { if (made) for (const x of Array.isArray(r) ? r : [r]) if (typeof x?.delete === "function") made.add(x); return r; };
    for (const [on, names] of [[Manifold, ["cube", "cylinder", "union", "hull"]], [real, ["translate", "transform", "rotate", "add", "subtract", "intersect", "decompose"]]]) for (const n of names) { const f = on[n]; on[n] = function (...a) { return keep(f.apply(this, a)); }; }
  }
  function clear(M, work, keep = () => []) { watch(M); const before = made; made = new Set(); try { const r = work(), stay = new Set(keep(r)); for (const x of made) if (!stay.has(x)) x.delete(); return r; } catch (e) { for (const x of made) x.delete(); throw e; } finally { made = before; } }
  const build = (design, M, box) => { const m = clear(M, () => make(design, M, box), (r) => [r.tray, r.lid, r.test]); m.M = M; m.free = () => { for (const x of new Set([m.tray, m.lid, m.test])) x?.delete(); }; return m; };
  const check = (design, m) => clear(m.M, () => look(design, m));

  // The printed pieces, as clean solids. M is the open source library Manifold.
  function make(design, M, box = layout(design)) {
    const { Manifold } = M, { W, L, H, set, all } = box, g = set.gap, T = set.wall, F = set.floor, cube = (x0, x1, y0, y1, z0, z1) => Manifold.cube([Math.max(0.01, x1 - x0), Math.max(0.01, y1 - y0), Math.max(0.01, z1 - z0)]).translate([x0, y0, z0]), rod = (d, h, seg = 40) => Manifold.cylinder(h, d / 2, d / 2, seg);
    const round = (x0, x1, y0, y1, z0, z1, r) => Manifold.hull([[x0 + r, y0 + r], [x1 - r, y0 + r], [x0 + r, y1 - r], [x1 - r, y1 - r]].map(([x, y]) => rod(2 * r, z1 - z0).translate([x, y, z0]))), sum = (list) => (list.length ? Manifold.union(list) : null), mat = (m) => [...m.a[0], 0, ...m.a[1], 0, ...m.a[2], 0, ...m.t, 1];
    const solid = (m, s, e = 0) => (s.d ? rod(s.d + 2 * e, s.h + 2 * e) : Manifold.cube([s.w + 2 * e, s.l + 2 * e, s.h + 2 * e], true).translate([0, 0, s.h / 2 + e])).translate([s.x, s.y, s.z - e]).transform(mat(m));
    const corner = [[-2.2, -2.2], [W + 2.2, -2.2], [-2.2, L + 2.2], [W + 2.2, L + 2.2]], cavity = cube(0, W, 0, L, 0, H + 30), holes = openings(box), cut = [], cutLid = [];
    // A box in the wall: from u0 to u1 along the wall, and from z0 to z1.
    const inWall = (side, u0, u1, z0, z1, a = 0, b = T) => ({ left: () => cube(-b, -a, u0, u1, z0, z1), right: () => cube(W + a, W + b, u0, u1, z0, z1), front: () => cube(u0, u1, -b, -a, z0, z1), back: () => cube(u0, u1, L + a, L + b, z0, z1) })[side](), tongues = [];
    const through = (h) => { const far = T + 14, piece = h.d ? rod(h.d, far, 48) : cube(-h.w / 2, h.w / 2, -h.h / 2, h.h / 2, 0, far); if (h.side === "lid") return piece.translate([h.u, h.v, H - 0.01]); const [X, Y, Z] = FACE[h.side], start = { left: [0.6, h.u, h.v], right: [W - 0.6, h.u, h.v], front: [h.u, 0.6, h.v], back: [h.u, L - 0.6, h.v] }[h.side]; return piece.transform([...X, 0, ...Y, 0, ...Z, 0, ...start, 1]); };
    for (const h of holes) if (h.side === "lid") cutLid.push(through(h)); else if (h.away <= 12) cut.push(through(h));
    for (const side of SIDES) {
      const groups = [], half = (h) => (h.d || h.w) / 2; for (const h of holes.filter((q) => q.open && q.side === side).sort((a, b) => a.u - b.u)) { const last = groups.at(-1); if (last && h.u - half(h) - last.b < 3) { last.b = Math.max(last.b, h.u + half(h)); last.list.push(h); } else groups.push({ a: h.u - half(h), b: h.u + half(h), list: [h] }); }
      for (const q of groups) {
        const one = q.list.length === 1, z = one ? q.list[0].v : Math.max(...q.list.map((h) => h.v + (h.d || h.h) / 2)); for (const h of q.list) cut.push(inWall(side, h.u - half(h), h.u + half(h), h.v, H + 1, -0.6, T + 14)); if (!one) cut.push(inWall(side, q.a, q.b, Math.min(...q.list.map((h) => h.v)), H + 1, -0.6, T + 14));
        if (H - z > 0.4) { const body = inWall(side, q.a + g, q.b - g, z, H + 0.02); tongues.push(one ? body.subtract(through(q.list[0])) : body); }
      }
    }
    // What holds the parts
    const add = [], addLid = [], drill = [], drillLid = [], press = [], screws = {}, count = (n, k) => (screws[n] = (screws[n] || 0) + k);
    for (const o of all) {
      const { s, m, item } = o, w2 = s.w / 2, l2 = s.l / 2, kind = way(s), local = (q) => q.transform(mat(m)), onLid = item.on === "lid"; if (o.part.hole) continue;
      if (item.on === "floor" || onLid) {
        const z0 = onLid ? 0 : -s.t - o.stand, z1 = onLid ? s.front : -s.t, to = onLid ? addLid : add;                          // from the floor up to the board, or from the board up to the lid
        if (kind === "posts") for (const h of s.holes) { const p = post(h); to.push(local(rod(h.d + 3.2, z1 - z0 + 0.02).translate([h.x, h.y, onLid ? z0 : z0 - 0.02]))); (onLid ? drillLid : drill).push(local(rod(p.pilot, z1 - z0 + (onLid ? T : F) - 0.8 + 0.1, 24).translate([h.x, h.y, onLid ? z0 - 0.1 : z0 - F + 0.8]))); if (h === s.holes[0]) count(`${p.screw} × ${long(s.t + z1 - z0 + (onLid ? T : F) - 0.8)} mm`, s.holes.length); }
        else {
          const height = kind === "pocket" ? Math.min(14, s.t * 0.6) : s.t + 1.6, a = Math.min(9, s.w * 0.3), b = Math.min(9, s.l * 0.3), pad = kind === "pocket" ? 3 : 2.2;
          for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const X = (v) => i * (w2 + g + v), Y = (v) => j * (l2 + g + v), q = (x0, x1, y0, y1, zA, zB) => cube(Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1), zA, zB), [zA, zB] = onLid ? [-s.t - 1.6, s.front] : [z0 - 0.02, z1 + height];
            to.push(local(q(X(0), X(1.6), Y(1.6), Y(-b), zA, zB)), local(q(X(1.6), X(-a), Y(0), Y(1.6), zA, zB))); if (z1 - z0 > 0.1) to.push(local(q(X(0.3), X(-pad), Y(0.3), Y(-pad), onLid ? z0 : z0 - 0.02, z1)));
            if (!onLid && i === j) { const [x, y] = at(m, i * (w2 - 2.2), j * (l2 - 2.2), 0); press.push({ o, x, y, z: o.stand + s.t + 0.4 }); }                 // the lid pushes here, so that the part cannot jump
          }
        }
      } else {
        // A part on a wall slides into two rails from above. The rails stand on the floor, so they print without support.
        const [k, wall, sign] = { front: [0, 0, 1], back: [0, L, -1], left: [1, 0, 1], right: [1, W, -1] }[item.on], u = k ? m.t[1] : m.t[0], half = wide(s, item) / 2, top = o.v + tall(s, item) / 2, low = o.v - tall(s, item) / 2, f = s.front, back = f + s.t + 2 * g;
        const bar = (u0, u1, d0, d1, z0, z1) => { const [a, b] = [Math.min(u0, u1), Math.max(u0, u1)], [c, d] = [wall + sign * d0, wall + sign * d1].sort((x, y) => x - y); return k ? cube(c, d, a, b, z0, z1) : cube(a, b, c, d, z0, z1); };
        for (const i of [-1, 1]) { const e = (v) => u + i * (half + g + v); add.push(bar(e(0), e(RAIL), -0.02, back + 1.6, -0.02, top), bar(e(0.1), e(-s.edge - g), -0.02, f, -0.02, top), bar(e(0.1), e(-s.edge - g), back, back + 1.6, -0.02, top), bar(e(0.1), e(-s.edge - g), -0.02, back + 1.6, -0.02, low)); }
      }
    }
    const keep = sum(all.flatMap((o) => (o.part.hole ? [solid(o.m, { ...board(o.s), z: -o.s.t - o.s.under, h: o.s.under + o.s.t - 0.05 }, 0.3)] : [...o.s.solids, ...o.s.pins].map((q) => solid(o.m, q, 0.5)).concat(free(o.s).map((q) => solid(o.m, q)), o.s.ports.filter((p) => p.out > 0).map((p) => solid(o.m, socket(o.s, p), 0.4))))));
    // The parts come in from above, so the way up must be free too.
    const lift = (o, q, e) => { const [x, y, z] = bounds(o.m, q); return cube(x[0] - e, x[1] + e, y[0] - e, y[1] + e, z[0] - e, H + 5); }, path = sum(all.filter((o) => o.item.on !== "lid" && !o.part.hole).flatMap((o) => [...o.s.solids, ...o.s.pins].map((q) => lift(o, q, 0.5)).concat(free(o.s).map((q) => lift(o, q, 0)), o.s.ports.filter((p) => p.out > 0).map((p) => lift(o, socket(o.s, p), 0.4)))));
    const carve = (list) => { const a = sum(list); return a && keep ? a.subtract(keep) : a; }, shell = sum([round(-T, W + T, -T, L + T, -F, H, Math.min(3, T + 1)), ...corner.map(([x, y]) => rod(8, H + F).translate([x, y, -F]))]).subtract(cavity);
    const held = carve(add), holders = held && path ? held.subtract(path) : held; let tray = holders ? shell.add(holders.intersect(cube(-0.03, W + 0.03, -0.03, L + 0.03, -0.03, H - 0.3))) : shell; const minus = sum([...cut, ...drill, ...corner.map(([x, y]) => rod(2.5, 12, 24).translate([x, y, H - 11.9]))]); tray = tray.subtract(minus); count(`M3 × ${long(T + 11.9)} mm`, 4);
    // The lid: a plate, a lip that goes into the box, and pins that keep the parts down.
    let lid = sum([round(-T, W + T, -T, L + T, H, H + T, Math.min(3, T + 1)), ...corner.map(([x, y]) => rod(8, T).translate([x, y, H]))]);
    const inside = sum([...all.map((o) => solid(o.m, { x: 0, y: 0, z: -o.s.t - o.s.under, w: o.s.w + 4.6, l: o.s.l + 4.6, h: thick(o.s) })), ...all.flatMap((o) => real(o.s).map((q) => solid(o.m, q, 0.6))), ...cut].filter(Boolean)), lip = cube(g, W - g, g, L - g, H - 2.5, H + 0.02).subtract(cube(g + 1.4, W - g - 1.4, g + 1.4, L - g - 1.4, H - 3, H + 1));
    const pins = press.filter((p) => H - p.z > 0.5).map((p) => ({ ...p, body: rod(3.6, H - p.z + 0.02, 24).translate([p.x, p.y, p.z]) })), blocked = [], hold = pins.filter((p) => { const bad = all.some((o) => (o !== p.o ? [...real(o.s), ...free(o.s)] : [...o.s.solids]).some((q) => !solid(o.m, q, 0.3).intersect(p.body).isEmpty())); if (bad) blocked.push(p.o); return !bad; });
    const hang = carve(addLid); lid = sum([lid, inside ? lip.subtract(inside) : lip, ...hold.map((p) => p.body), ...tongues, ...(hang ? [hang] : [])]); const slots = []; if (set.air) for (let x = 6; x < W - 6; x += 5) slots.push(cube(x, x + 2, Math.max(5, L * 0.2), Math.min(L - 5, L * 0.8), H - 0.01, H + T + 1));
    const quiet = all.filter((o) => o.item.on === "lid").map((o) => solid(o.m, { x: 0, y: 0, z: -1, w: o.s.w + 4, l: o.s.l + 4, h: 40 })), vents = slots.length ? (quiet.length ? sum(slots).subtract(sum(quiet)) : sum(slots)).subtract(sum([Manifold.cube([0.01, 0.01, 0.01]).translate([-90, 0, 0]), ...hold.map((p) => rod(5, 30).translate([p.x, p.y, H - 5]))])) : null;
    lid = lid.subtract(sum([...cutLid, ...drillLid, ...(vents ? [vents] : []), ...corner.map(([x, y]) => rod(3.4, T + 2, 24).translate([x, y, H - 1]))]));
    // Small crumbs that hang in the air cannot be printed, so only the big piece stays.
    const whole = (piece) => piece.decompose().sort((a, b) => b.volume() - a.volume())[0]; tray = whole(tray); lid = whole(lid);
    // A small piece to test first: only what touches the parts.
    const spots = [...all.filter((o) => o.item.on === "floor").map((o) => { const b = bounds(o.m, board(o.s)); return cube(b[0][0] - 3, b[0][1] + 3, b[1][0] - 3, b[1][1] + 3, -1.2, o.stand + Math.min(o.s.t, 6) + 2); }), ...holes.filter((h) => h.side !== "lid" && h.away <= 12).map((h) => { const a = (h.d || h.w) / 2 + 4, z = h.v + (h.d || h.h) / 2 + 3; return { left: () => cube(-T - 1, 1, h.u - a, h.u + a, -1.2, z), right: () => cube(W - 1, W + T + 1, h.u - a, h.u + a, -1.2, z), front: () => cube(h.u - a, h.u + a, -T - 1, 1, -1.2, z), back: () => cube(h.u - a, h.u + a, L - 1, L + T + 1, -1.2, z) }[h.side](); }), ...all.filter((o) => !["floor", "lid"].includes(o.item.on) && !o.part.hole).map((o) => cube(o.b[0][0] - 4, o.b[0][1] + 4, o.b[1][0] - 4, o.b[1][1] + 4, -1.2, o.v + tall(o.s, o.item) / 2))], test = spots.length ? tray.intersect(sum(spots)) : null;
    return { box, tray, lid, test, holes, screws, blocked, solid, cube };
  }

  // Does it fit? bad: it cannot be built. care: look at it.
  function look(design, made) {
    const { box, tray, lid, holes, blocked, solid, cube } = made, { all, set, W, L, H } = box, out = [], say = (level, text, ...ids) => { if (!out.some((x) => x.text === text && x.ids.join() === ids.join())) out.push({ level, text, ids }); }, name = (o) => o.part.name;
    if (!all.length) return [{ level: "care", text: "The box is empty. Add a part.", ids: [] }];
    const bodies = all.map((o) => real(o.s).map((q) => solid(o.m, q)));
    all.forEach((a, i) => all.slice(i + 1).forEach((b, j) => { const k = i + 1 + j; if (!touch(a.b, b.b, 0.5)) return; const hit = bodies[i].some((p) => bodies[k].some((q) => p.intersect(q).volume() > 0.05)), near = hit || [...real(a.s), ...free(a.s)].some((p) => [...real(b.s), ...free(b.s)].some((q) => touch(bounds(a.m, p), bounds(b.m, q), 0.5))); if (hit) say("bad", `${name(a)} and ${name(b)} are in the same place.`, a.item.id, b.item.id); else if (near) say("care", `${name(a)} and ${name(b)} are very close. A cable needs room too.`, a.item.id, b.item.id); }));
    all.forEach((o, i) => { for (const [piece, word] of [[tray, "box"], [lid, "lid"]]) if (bodies[i].reduce((n, b) => n + b.intersect(piece).volume(), 0) > 0.4) say("bad", `${name(o)} touches the ${word}.`, o.item.id); });
    // Can it go in from above? Every piece is stretched up to over the box.
    for (const o of all) if (o.item.on !== "lid" && !o.part.hole && real(o.s).some((q) => { const [x, y, z] = bounds(o.m, q); return cube(x[0], x[1], y[0], y[1], Math.max(0.05, (z[0] + z[1]) / 2), H + 20).intersect(tray).volume() > 0.4; })) say("bad", `${name(o)} cannot go in from above.`, o.item.id);
    for (const h of holes) {
      if (h.port) { if (h.away > 8) say("bad", `${name(h.o)}: the ${h.port.name} plug cannot reach the wall. Move the part to the ${h.side} wall, or turn it.`, h.o.item.id); else if (h.away > 3) say("care", `${name(h.o)}: the ${h.port.name} socket is ${h.away.toFixed(1)} mm behind the wall. Check that your plug is long enough.`, h.o.item.id); }
      if (h.side !== "lid" && (h.port ? h.away <= 8 : true)) { const len = h.side === "left" || h.side === "right" ? L : W, a = (h.d || h.w) / 2; if (h.u - a < 0.8 || h.u + a > len - 0.8) say("bad", `${name(h.o)}: the opening is too close to a corner of the box.`, h.o.item.id); if (!h.open && h.top > H - 0.8) say("care", `${name(h.o)}: the opening goes up to the lid. Make the box a little higher.`, h.o.item.id); }
    }
    holes.forEach((a, i) => holes.slice(i + 1).forEach((b) => { if (a.o !== b.o && crossing(a, b)) say("bad", `The openings of ${name(a.o)} and ${name(b.o)} touch each other.`, a.o.item.id, b.o.item.id); }));
    for (const o of all) { if (o.part.sure === "measure" && !o.item.mine) say("care", `Measure your ${name(o)}. Shops sell different sizes.`, o.item.id); if (o.part.hot && !set.air) say("care", `${name(o)} gets hot. Turn on the air holes.`, o.item.id); }
    for (const o of new Set(blocked)) say("care", `The lid cannot hold ${name(o)} down here. Use a drop of glue.`, o.item.id);
    for (const o of all.filter((q) => q.item.on === "lid" && way(q.s) !== "posts" && !q.part.hole)) say("care", `${name(o)} has no sure screw holes. Use a drop of glue in the lid.`, o.item.id);
    if (set.wall < 1.6) say("care", "The wall is thin. 2 mm is stronger.");
    const big = Math.max(W, L) + 2 * set.wall + 9; if (big > set.bed) say("bad", `The box is ${big.toFixed(0)} mm long, and your printer has ${set.bed} mm.`);
    return out.sort((a, b) => (a.level === "bad" ? 0 : 1) - (b.level === "bad" ? 0 : 1));
  }

  // Put the parts in good order: sockets to a wall, and the rest beside it.
  function tidy(design) {
    const d = clean(design), items = d.items.filter((i) => i.on === "floor").map((i) => { const s = shape(i), p = s.ports.filter((q) => !q.inside), edges = [...new Set(p.map((q) => q.edge))]; if (edges.length === 1) i.turn = (SIDES.indexOf("left") - SIDES.indexOf(edges[0]) + 4) % 4; else i.turn = 0; const [a, b] = layout({ ...d, items: [{ ...i, x: 0, y: 0 }] }).all[0].core; return { i, p: p.length, two: edges.length > 1, x0: a[0], x1: a[1], y0: b[0], y1: b[1] }; });
    let y = 0, right = 0; const put = (o, x, yy) => { o.i.x = Math.round((x - o.x0) * 2) / 2; o.i.y = Math.round((yy - o.y0) * 2) / 2; }, w = (o) => o.x1 - o.x0, l = (o) => o.y1 - o.y0;
    for (const o of items.filter((q) => q.p && !q.two)) { put(o, 0, y); y += l(o) + 3; right = Math.max(right, w(o)); }
    let x = right + (right ? 3 : 0), yy = 0, col = 0; const rest = items.filter((q) => !q.p), deep = Math.max(y - 3, ...items.map(l), 0); for (const o of rest.sort((a, b) => l(b) - l(a))) { if (yy && yy + l(o) > deep) { x += col + 3; yy = 0; col = 0; } put(o, x, yy); yy += l(o) + 3; col = Math.max(col, w(o)); }
    if (col) x += col + 3; for (const o of items.filter((q) => q.two)) { put(o, x, 0); x += w(o) + 8; }                 // sockets on two sides need the corner, so this one comes last
    const all = items.length ? [Math.min(...items.map((o) => o.i.x + o.x0)), Math.max(...items.map((o) => o.i.x + o.x1)), Math.min(...items.map((o) => o.i.y + o.y0)), Math.max(...items.map((o) => o.i.y + o.y1))] : [0, 40, 0, 40];
    let u = all[0]; for (const i of d.items.filter((q) => q.on === "lid")) { const s = shape(i), a = wide(s, i); i.x = Math.round((u + a / 2 + 2) * 2) / 2; i.y = Math.round(all[2] + all[3]) / 2; u += a + 5; }
    // The parts on a wall: try many places, and take the one where no opening touches another one and the box stays small.
    const done = d.items.filter((i) => i.on === "floor" || i.on === "lid");
    for (const i of d.items.filter((q) => !done.includes(q)).sort((a, b) => wide(shape(b), b) - wide(shape(a), a))) {
      const p = PARTS[i.part], home = i.on; let best = null;
      for (const on of p.on.filter((w) => w !== "lid")) for (const up of p.hole ? [4, 12, 22] : [0]) { const k = on === "left" || on === "right" ? 1 : 0, half = wide(shape(i), i) / 2 + 3, [a, b] = [all[2 * k] + Math.min(half, (all[2 * k + 1] - all[2 * k]) / 2), all[2 * k + 1] - Math.min(half, (all[2 * k + 1] - all[2 * k]) / 2)]; for (let u = a; u <= b + 0.01; u += Math.max(2, (b - a) / 24)) { const q = { ...i, on, up, [k ? "y" : "x"]: Math.round(u * 2) / 2 }, box = layout({ ...d, items: [...done, q] }), h = openings(box), mine = box.all.at(-1); let bad = on === home ? 0 : 400;
        for (const o of h) { if (o.port) bad += 60 * Math.max(0, o.away - 1.5); if (o.o !== mine && h.some((w) => w.o === mine && crossing(o, w, 3))) bad += 5000; } for (const o of box.all) if (o !== mine && [...real(o.s), ...free(o.s)].some((x) => [...real(mine.s), ...free(mine.s)].some((y) => touch(bounds(o.m, x), bounds(mine.m, y), 1)))) bad += 5000;
        const cost = bad + (box.W * box.L) / 25 + box.H * 4 + Math.abs(u - (a + b) / 2) * 0.05; if (!best || cost < best.cost) best = { cost, q }; if (b - a < 0.1) break; } }
      Object.assign(i, best.q); done.push(i);
    }
    return d;
  }
  // A binary STL file. The printer programs read the numbers as millimetres.
  function stl(piece, flip = false) {
    const p = flip ? piece.rotate([180, 0, 0]) : piece, low = p.boundingBox().min[2], mesh = p.translate([0, 0, -low]).getMesh(), n = mesh.numTri, out = new DataView(new ArrayBuffer(84 + 50 * n)), v = (i) => { const k = mesh.triVerts[i] * mesh.numProp; return [mesh.vertProperties[k], mesh.vertProperties[k + 1], mesh.vertProperties[k + 2]]; }; out.setUint32(80, n, true);
    for (let i = 0; i < n; i++) { const [a, b, c] = [v(3 * i), v(3 * i + 1), v(3 * i + 2)], e = [0, 1, 2].map((k) => b[k] - a[k]), f = [0, 1, 2].map((k) => c[k] - a[k]), q = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], s = Math.hypot(...q) || 1; [...q.map((x) => x / s), ...a, ...b, ...c].forEach((x, k) => out.setFloat32(84 + 50 * i + 4 * k, x, true)); }
    return out.buffer;
  }
  root.Snug = { SET, LIMIT, clean, layout, openings, build, check, tidy, stl, axes, at, bounds, board, real, free, socket, way, post, turn, thick }; if (typeof module !== "undefined") module.exports = root.Snug;
})(typeof window === "undefined" ? globalThis : window);
