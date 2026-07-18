// Pyodide + build123d, running off the main thread so the UI never freezes
// during the (slow) OpenCASCADE geometry build. Also caches generated STLs by
// parameter set, so revisiting a config returns instantly.
//
// Protocol (worker -> main):
//   {type:"status", text}         boot progress
//   {type:"log", text}            console line
//   {type:"ready"}                runtime is up, first generate can run
//   {type:"result", id, stl(ArrayBuffer, transferred), cadMs, wallMs, cached}
//   {type:"error", id?, message}
// Protocol (main -> worker):
//   {type:"generate", id, params}

importScripts("https://cdn.jsdelivr.net/pyodide/v0.28.0a3/full/pyodide.js");

let pyodide = null;
const cache = new Map();   // JSON(params) -> Uint8Array (STL bytes)

const status = (text) => self.postMessage({ type: "status", text });
const log = (text) => self.postMessage({ type: "log", text });

// See pyodide.html for why we install cadquery-ocp + mock cadquery-ocp-novtk.
const SETUP = `
import micropip
micropip.set_index_urls(["https://yeicor.github.io/OCP.wasm", "https://pypi.org/simple"])
print("installing lib3mf ...")
await micropip.install("lib3mf")
micropip.add_mock_package("py-lib3mf", "2.4.1", modules={"py_lib3mf": "from lib3mf import *"})
print("installing OpenCASCADE WASM (cadquery-ocp, the big one) ...")
await micropip.install("cadquery-ocp")
micropip.add_mock_package("cadquery-ocp-novtk", "7.9.3.0")
print("installing build123d ...")
await micropip.install(["build123d", "sqlite3"])
import build123d
print("build123d", build123d.__version__, "ready")
`;

const DRIVER = `
import json, time, gridfinity_b123 as g
_p = json.loads(PARAMS_JSON)
_p["dividers_x"] = int(_p["dividers_x"])
_p["dividers_y"] = int(_p["dividers_y"])
_t = time.time()
part = g.build_bin(g.GridfinityParams(**_p))
g.export_stl(part, "/tmp/out.stl", tolerance=0.1)
round((time.time() - _t) * 1000)
`;

async function boot() {
  status("Booting Python WebAssembly runtime…");
  pyodide = await loadPyodide({ stdout: log, stderr: log });
  status("Installing numpy / micropip…");
  await pyodide.loadPackage(["micropip", "numpy", "sqlite3", "typing-extensions"]);
  status("Downloading build123d + OpenCASCADE WASM (~40 MB, cached after)…");
  await pyodide.runPythonAsync(SETUP);
  status("Loading gridfinity_b123.py…");
  const src = await (await fetch("./gridfinity_b123.py")).text();
  pyodide.FS.writeFile("/gridfinity_b123.py", src);
  pyodide.runPython("import sys; sys.path.insert(0, '/')");
  log("runtime ready ✔");
  self.postMessage({ type: "ready" });
}

const bootPromise = boot().catch((e) =>
  self.postMessage({ type: "error", message: "boot: " + (e.message || e) })
);

self.onmessage = async (ev) => {
  const msg = ev.data;
  if (msg.type !== "generate") return;
  await bootPromise;
  if (!pyodide) return;

  const key = JSON.stringify(msg.params);

  // Cache hit — hand back a fresh copy so the cached buffer survives transfer.
  if (cache.has(key)) {
    const copy = new Uint8Array(cache.get(key));
    self.postMessage(
      { type: "result", id: msg.id, cached: true, cadMs: 0, wallMs: 0, stl: copy.buffer },
      [copy.buffer]
    );
    return;
  }

  try {
    pyodide.globals.set("PARAMS_JSON", key);
    const t0 = performance.now();
    const cadMs = await pyodide.runPythonAsync(DRIVER);
    const bytes = pyodide.FS.readFile("/tmp/out.stl");   // Uint8Array (FS copy)
    const stored = new Uint8Array(bytes);                // keep for cache
    cache.set(key, stored);
    const copy = new Uint8Array(stored);                 // transfer a duplicate
    self.postMessage(
      {
        type: "result", id: msg.id, cached: false,
        cadMs, wallMs: Math.round(performance.now() - t0), stl: copy.buffer,
      },
      [copy.buffer]
    );
  } catch (e) {
    self.postMessage({ type: "error", id: msg.id, message: e.message || String(e) });
  }
};
