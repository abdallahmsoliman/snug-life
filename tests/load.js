// The 3D library in the tests. It is the same file as in the page. It must think that it is in a browser, so "process" is hidden while it starts.
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
let ready; module.exports = () => (ready ??= (async () => {
  const lib = vm.runInThisContext(`(function (window, self) { ${fs.readFileSync(path.join(__dirname, "../code/lib.js"), "utf8")}; return SnugLib; })`)(globalThis, globalThis), keep = globalThis.process;
  delete globalThis.process; globalThis.window ??= globalThis; try { return await lib.loadManifold(); } finally { globalThis.process = keep; }
})());
