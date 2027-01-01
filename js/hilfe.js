/* Kleine Helfer */
export const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
export const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
export const wahl = (l) => l[(Math.random() * l.length) | 0];

/** Element bauen: el("div", { class:"x", onclick: fn }, [kinder]) */
export function el(tag, attrs = {}, kinder = []) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k === "svg") n.innerHTML = v;            // nur feste Symbole aus dieser App
    else if (k === "style" && typeof v === "object") { for (const [a, b] of Object.entries(v)) a.startsWith("--") ? n.style.setProperty(a, b) : (n.style[a] = b); }
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else if (k in n && typeof v !== "string") n[k] = v;
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of [].concat(kinder)) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}

/** Text in der gewünschten Sprache, sonst Deutsch, sonst irgendeine. */
export const tx = (o, s) => (typeof o === "string" ? o : !o ? "" : o[s] || o.de || Object.values(o).find(Boolean) || "");

const i = (d, extra = "") => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
export const SYMBOL = {
  weiter: i('<path d="M12 24h22M25 13l11 11-11 11"/>'),
  zurueck: i('<path d="M36 24H14M23 13L12 24l11 11"/>'),
  ton: i('<path d="M8 19v10h7l10 8V11l-10 8z" fill="currentColor"/><path d="M32 17q5 7 0 14M37 11q9 13 0 26"/>'),
  stopp: i('<rect x="14" y="14" width="20" height="20" rx="3" fill="currentColor"/>'),
  haus: i('<path d="M7 24L24 9l17 15M12 21v18h24V21"/><path d="M20 39V29h8v10" />'),
  buch: i('<path d="M24 14q-8-6-17-4v25q9-2 17 4 8-6 17-4V10q-9-2-17 4zM24 14v25"/>'),
  schloss: i('<rect x="11" y="22" width="26" height="18" rx="4" fill="currentColor"/><path d="M16 22v-6a8 8 0 0116 0v6"/>'),
  mikro: i('<rect x="18" y="6" width="12" height="22" rx="6" fill="currentColor"/><path d="M11 22a13 13 0 0026 0M24 35v7"/>'),
  play: i('<path d="M16 10l22 14-22 14z" fill="currentColor"/>'),
  ok: i('<path d="M10 25l10 10 19-22"/>'),
  plus: i('<path d="M24 10v28M10 24h28"/>'),
  zu: i('<path d="M13 13l22 22M35 13L13 35"/>'),
  hand: i('<path d="M18 25V10a3 3 0 016 0v12M24 21a3 3 0 016 0v3M30 23a3 3 0 016 0v8q0 11-10 11-7 0-10-6l-6-10a3 3 0 015-3l3 4"/>'),
  nochmal: i('<path d="M37 18a15 15 0 101 10M38 8v11H27"/>'),
  auf: i('<path d="M24 38V12M13 22l11-11 11 11"/>'),
  ab: i('<path d="M24 10v26M13 26l11 11 11-11"/>')
};
export const FLAGGE = {
  de: '<svg viewBox="0 0 30 20" aria-hidden="true"><path fill="#1b1b1b" d="M0 0h30v7H0z"/><path fill="#D8342B" d="M0 6.7h30v6.7H0z"/><path fill="#FFC72C" d="M0 13.3h30V20H0z"/></svg>',
  pt: '<svg viewBox="0 0 30 20" aria-hidden="true"><path fill="#2E9B4F" d="M0 0h30v20H0z"/><path fill="#FFD23F" d="M15 2.4L27 10 15 17.6 3 10z"/><circle cx="15" cy="10" r="4.4" fill="#2B4BA0"/></svg>'
};

/** Halten statt Tippen: für alles, was Kinder nicht aus Versehen auslösen sollen. */
export function halteKnopf(knopf, ms, fn) {
  let t = null;
  knopf.style.setProperty("--halte", ms + "ms");
  const los = (e) => { e.preventDefault(); knopf.classList.add("haelt"); clearTimeout(t); t = setTimeout(() => { knopf.classList.remove("haelt"); fn(); }, ms); };
  const aus = () => { clearTimeout(t); if (knopf.classList.contains("haelt")) { knopf.classList.remove("haelt"); knopf.classList.add("zu-kurz"); setTimeout(() => knopf.classList.remove("zu-kurz"), 900); } };
  knopf.addEventListener("pointerdown", los);
  for (const a of ["pointerup", "pointerleave", "pointercancel"]) knopf.addEventListener(a, aus);
  knopf.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } });
}

const geladen = new Map();
export function ladeSkript(src) {
  if (!geladen.has(src)) geladen.set(src, new Promise((ok, nein) => {
    const s = el("script", { src });
    s.onload = ok;
    s.onerror = () => { geladen.delete(src); nein(new Error("Nicht geladen: " + src)); };
    document.head.append(s);
  }));
  return geladen.get(src);
}
export const groesse = (n) => (n > 1e9 ? (n / 1e9).toFixed(1).replace(".", ",") + " GB" : n > 1e6 ? Math.round(n / 1e6) + " MB" : Math.round(n / 1e3) + " KB");
