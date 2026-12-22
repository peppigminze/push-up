// Kleine Helfer für die Oberfläche. Texte immer über textContent, nie als HTML.
export const $ = (id) => document.getElementById(id);
export const num = (n) => n.toLocaleString('de-CH');
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
export const button = (cls, text, onclick) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = onclick; return b; };
export function toast(text) {
  const t = $('toast'); t.textContent = text; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 4000);
}

/** Strichliste: Fünferbündel, die ersten `have` Striche kräftig. Bündel werden kleiner, bis alles in w × h passt. */
export function tally(goal, have, w = 300, h = 60) {
  const groups = Math.ceil(goal / 5);
  let s = 40, per = 1;
  for (; s > 8; s--) {
    per = Math.floor((w + s * 0.45) / (s * 1.45));
    if (Math.ceil(groups / per) * s * 1.4 - s * 0.4 <= h) break;
  }
  const line = (i) => {
    const g = Math.floor(i / 5), n = i % 5, x = (g % per) * s * 1.45, y = Math.floor(g / per) * s * 1.4, r = (v) => v.toFixed(1);
    return n < 4 ? `M${r(x + s * (0.14 + n * 0.24))} ${r(y)}v${r(s)}` : `M${r(x)} ${r(y + s * 0.78)}L${r(x + s)} ${r(y + s * 0.22)}`;
  };
  const all = Array.from({ length: goal }, (_, i) => line(i)), rows = Math.ceil(groups / per);
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `-2 -2 ${w + 4} ${Math.ceil(rows * s * 1.4 - s * 0.4) + 4}`); svg.setAttribute('class', 'tally'); svg.setAttribute('aria-hidden', 'true');
  for (const [cls, d] of [['open', all.slice(have)], ['done', all.slice(0, have)]]) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('class', cls); p.setAttribute('d', d.join('')); p.setAttribute('stroke-width', Math.max(1.3, s * 0.11).toFixed(1)); svg.append(p);
  }
  return svg;
}
