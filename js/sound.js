import { settings } from './store.js';
let ctx;
/** Muss aus einem Fingertipp heraus aufgerufen werden, sonst bleibt iOS stumm. */
export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) { ctx ??= new AC(); ctx.resume?.(); }
  if (settings().sound === 'voice' && 'speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u);
  }
}
function tone(freq, at = 0, len = 0.12) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.frequency.value = freq; o.connect(g).connect(ctx.destination);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.start(t); o.stop(t + len + 0.02);
}
export function say(text) {
  if (settings().sound !== 'voice' || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 1.25;
  speechSynthesis.speak(u);
}
export function rep(n) { if (settings().sound === 'off') return; tone(660); say(String(n)); }
export function ready() { if (settings().sound === 'off') return; tone(440, 0, 0.1); tone(660, 0.12, 0.14); say('Bereit'); }
export function goal() {
  if (settings().sound === 'off') return;
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.2)); say('Geschafft');
}
