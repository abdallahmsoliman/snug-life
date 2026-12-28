// Your own photos. They stay in this browser on this device, and nothing is sent anywhere.
(function (root) {
  const NAME = "my-photos", BIG = 900, urls = new Map(), blobs = new Map();
  let store = null;
  const wait = (r) => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
  const table = (mode) => store.transaction(NAME, mode).objectStore(NAME);
  const show = (id, blob) => { if (urls.has(id)) URL.revokeObjectURL(urls.get(id)); if (blob) { urls.set(id, URL.createObjectURL(blob)); blobs.set(id, blob); } else { urls.delete(id); blobs.delete(id); } };

  async function open(app) {
    const ask = indexedDB.open(app + "-photos", 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore(NAME);
    store = await wait(ask);
    const t = table("readonly"), [ids, all] = await Promise.all([wait(t.getAllKeys()), wait(t.getAll())]);
    ids.forEach((id, i) => show(id, all[i]));
  }
  // Makes the photo small. Drawing it again also removes the hidden data of the camera, like the place.
  async function small(file) {
    if (!/^image\//.test(file.type)) throw new Error("This is not a photo.");
    let pic; try { pic = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { throw new Error("This photo cannot be opened. Try a JPG or PNG."); }
    const k = Math.min(1, BIG / Math.max(pic.width, pic.height)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(pic.width * k)); c.height = Math.max(1, Math.round(pic.height * k));
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(pic, 0, 0, c.width, c.height); pic.close();
    return new Promise((yes) => c.toBlob(yes, "image/jpeg", 0.85));
  }
  async function set(id, file) {
    const blob = await small(file);
    if (!store) throw new Error("This browser cannot keep photos.");
    try { await wait(table("readwrite").put(blob, id)); } catch { throw new Error("There is no space left for this photo."); }
    show(id, blob);
  }
  async function remove(id) { if (!store || !urls.has(id)) return; await wait(table("readwrite").delete(id)); show(id, null); }

  // Photos inside a saved copy: as text, and back again. Every photo is drawn again, so a strange file cannot come in.
  const pack = async (ids) => Object.fromEntries(await Promise.all([...ids].filter((id) => blobs.has(id)).map((id) => new Promise((yes) => { const f = new FileReader(); f.onload = () => yes([id, f.result]); f.readAsDataURL(blobs.get(id)); }))));
  async function unpack(photos, ids) {
    for (const id of ids) {
      const m = /^data:(image\/jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(photos && typeof photos[id] === "string" ? photos[id].slice(0, 3e6) : ""); if (!m) continue;
      try { await set(id, new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] })); } catch { /* this photo is broken, the rest still comes */ }
    }
  }
  // The buttons: add, change, remove. "done" runs after every change.
  function buttons(id, done, look = "plain") {
    const make = (tag, props) => Object.assign(document.createElement(tag), props), all = make("span", { className: "photobuttons" }), say = make("small", { className: "wrong" }), file = make("input", { type: "file", accept: "image/*", hidden: true });
    const press = (label, go) => make("button", { type: "button", className: look, textContent: label, onclick: go });
    file.onchange = async () => { const f = file.files[0]; file.value = ""; if (!f) return; say.textContent = ""; try { await set(id, f); done(); } catch (e) { say.textContent = e.message; } };
    all.append(press(urls.has(id) ? "Change photo" : "Add a photo", () => file.click()), file); if (urls.has(id)) all.append(press("Remove photo", async () => { await remove(id); done(); })); all.append(say); return all;
  }
  root.MyPhotos = { open: (app) => open(app).catch(() => { store = null; }), get: (id) => urls.get(id), ids: () => [...urls.keys()], set, remove, pack, unpack, buttons };
})(window);
