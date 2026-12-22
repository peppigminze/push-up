import { RepCounter } from './counter.js';
import { loadModel } from './assets.js';
const BASE = new URL('../vendor/mediapipe/', import.meta.url).href;
let landmarker, delegate;

async function create(kind) {
  const { PoseLandmarker } = await import(BASE + 'vision_bundle.mjs');
  const files = { wasmLoaderPath: BASE + 'vision_wasm_internal.js', wasmBinaryPath: BASE + 'vision_wasm_internal.wasm' };
  delegate = kind;
  return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: BASE + 'pose_landmarker_lite.task', delegate: kind },
    runningMode: 'VIDEO', numPoses: 1,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
}
async function getLandmarker() {
  if (landmarker) return landmarker;
  try { landmarker = await create('GPU'); } catch { landmarker = await create('CPU'); }
  return landmarker;
}

export function cameraError(e) {
  switch (e?.name) {
    case 'NotAllowedError': return 'Die Kamera ist gesperrt. Erlaube sie in den Einstellungen deines Handys für diese App und starte neu.';
    case 'NotFoundError': case 'OverconstrainedError': return 'Es wurde keine Kamera gefunden.';
    case 'NotReadableError': return 'Eine andere App benutzt gerade die Kamera. Schliesse sie und versuche es nochmals.';
    default: return navigator.mediaDevices
      ? 'Die Bewegungserkennung konnte nicht starten. Prüfe beim ersten Mal die Internetverbindung und versuche es nochmals.'
      : 'Dieser Browser gibt die Kamera nicht frei. Öffne die App in Safari oder Chrome.';
  }
}

export class Session {
  constructor({ video, canvas, sens, facing, onUpdate, onLoad, onError }) {
    Object.assign(this, { video, canvas, facing, onUpdate, onLoad, onError });
    this.counter = new RepCounter(sens); this.alive = true; this.last = 0; this.frame = this.frame.bind(this);
  }
  async start() {
    try {
      if (!navigator.mediaDevices) throw new Error('no camera api');
      await this.openCamera();
      await loadModel((p) => this.alive && this.onLoad(p));
      if (!this.alive) return;
      this.onLoad(1);
      await getLandmarker();
      if (!this.alive) return;
      this.onLoad(null);
      this.keepAwake();
      requestAnimationFrame(this.frame);
    } catch (e) { console.error(e); if (this.alive) { this.stop(); this.onError(cameraError(e)); } }
  }
  async openCamera() {
    this.closeStream();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: this.facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
    });
    if (!this.alive) { stream.getTracks().forEach((t) => t.stop()); return; }
    this.stream = stream;
    this.video.srcObject = stream;
    this.video.classList.toggle('mirror', this.facing === 'user');
    this.canvas.classList.toggle('mirror', this.facing === 'user');
    await this.video.play();
  }
  async flip() {
    const before = this.facing;
    this.facing = before === 'user' ? 'environment' : 'user';
    this.counter.reset();
    try { await this.openCamera(); } catch (e) {
      this.facing = before;
      try { await this.openCamera(); } catch (e2) { this.stop(); this.onError(cameraError(e2)); }
    }
    return this.facing;
  }
  async frame(now) {
    if (!this.alive) return;
    const v = this.video;
    if (v.readyState >= 2 && v.videoWidth && v.currentTime !== this.last) {
      this.last = v.currentTime;
      let res;
      try { res = landmarker.detectForVideo(v, now); } catch (e) {
        console.error(e);
        if (delegate !== 'GPU') { this.stop(); this.onError(cameraError(e)); return; }
        // Manche Handys melden GPU-Unterstützung, scheitern aber beim ersten Bild.
        try { landmarker = await create('CPU'); } catch (e2) { landmarker = null; this.stop(); this.onError(cameraError(e2)); return; }
      }
      if (res && this.alive) {
        const lm = res.landmarks[0];
        this.draw(lm);
        this.onUpdate(this.counter.update(lm, res.worldLandmarks[0], now));
      }
    }
    if (this.alive) requestAnimationFrame(this.frame);
  }
  draw(lm) {
    const c = this.canvas, v = this.video, g = c.getContext('2d');
    if (c.width !== v.videoWidth || c.height !== v.videoHeight) { c.width = v.videoWidth; c.height = v.videoHeight; }
    g.clearRect(0, 0, c.width, c.height);
    if (!lm) return;
    const w = Math.max(4, c.width / 110);
    const line = (ids, col) => {
      if (ids.some((i) => lm[i].visibility < 0.5)) return;
      g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
      ids.forEach((i, n) => g[n ? 'lineTo' : 'moveTo'](lm[i].x * c.width, lm[i].y * c.height)); g.stroke();
    };
    line([11, 12], '#fff'); line([11, 23], '#fff'); line([12, 24], '#fff');
    line([11, 13, 15], '#ff3030'); line([12, 14, 16], '#ff3030');
  }
  async keepAwake() {
    try {
      this.lock = await navigator.wakeLock?.request('screen');
      if (!this.alive) this.lock?.release();
    } catch { /* nicht überall verfügbar */ }
  }
  closeStream() { this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; }
  stop() { this.alive = false; this.closeStream(); this.video.srcObject = null; this.lock?.release().catch(() => {}); }
}
