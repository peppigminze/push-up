// Grosse Dateien für die Bewegungserkennung. Eigener Cache, damit App-Updates sie nicht neu laden.
export const MODEL_CACHE = 'liegestuetz-modell-1';
const BASE = 'vendor/mediapipe/';
export const MODEL_FILES = [
  [BASE + 'vision_bundle.mjs', 168000],
  [BASE + 'vision_wasm_internal.js', 345000],
  [BASE + 'vision_wasm_internal.wasm', 13793926],
  [BASE + 'pose_landmarker_lite.task', 5777746],
];
const TOTAL = MODEL_FILES.reduce((s, f) => s + f[1], 0);

export async function modelReady() {
  if (!('caches' in window)) return false;
  const c = await caches.open(MODEL_CACHE);
  return (await Promise.all(MODEL_FILES.map(([u]) => c.match(u)))).every(Boolean);
}
let running;
/** Lädt fehlende Dateien. onProgress bekommt 0 bis 1. */
export function loadModel(onProgress) {
  return running ??= (async () => {
    const c = await caches.open(MODEL_CACHE);
    let done = 0;
    for (const [url, size] of MODEL_FILES) {
      if (!(await c.match(url))) {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${url}: ${res.status}`);
        const parts = []; let got = 0;
        const reader = res.body.getReader();
        for (;;) {
          const { done: end, value } = await reader.read();
          if (end) break;
          parts.push(value); got += value.length;
          onProgress(Math.min(1, (done + Math.min(got, size)) / TOTAL));
        }
        const type = url.endsWith('.wasm') ? 'application/wasm' : /js$/.test(url) ? 'text/javascript' : 'application/octet-stream';
        await c.put(url, new Response(new Blob(parts, { type }), { headers: { 'Content-Type': type } }));
      }
      done += size; onProgress(done / TOTAL);
    }
  })().finally(() => { running = null; });
}
