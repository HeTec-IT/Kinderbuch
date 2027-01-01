/* Start der App: Welt ↔ Buch ↔ Elternbereich */
import { el } from "./hilfe.js";
import { alleBuecher, aendereBuch, gleicheAb, ladeBilder, uebernimmAlte, wert, setzeWert, bleibDa } from "./daten.js";
import { starteAudio, setzeLautstaerke } from "./klang.js";
import { Leser } from "./leser.js";
import { TIER_FOLGE } from "./tiere.js";
import { Welt } from "./welt.js";
import { Memory } from "./memory.js";

const $ = (i) => document.getElementById(i);

/* ---------- Einstellungen ---------- */
const einstellung = {
  sprache: "de", laut: 0.8,
  async lade() { for (const k of ["sprache", "laut"]) this[k] = await wert("e_" + k, this[k]).catch(() => this[k]); this.wende(); },
  setze(k, v) { this[k] = v; this.wende(); setzeWert("e_" + k, v).catch(() => {}); },
  wende() { setzeLautstaerke(this.laut); }
};

/* ---------- Kinderhände: kein Zoomen, kein Ziehen, kein Menü ---------- */
const imEltern = (e) => e.target.closest && e.target.closest(".eltern");
for (const t of ["gesturestart", "gesturechange"]) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
document.addEventListener("touchmove", (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
document.addEventListener("contextmenu", (e) => { if (!imEltern(e)) e.preventDefault(); });
document.addEventListener("dragstart", (e) => e.preventDefault());
for (const t of ["pointerdown", "keydown"]) document.addEventListener(t, starteAudio, { capture: true });

/* ---------- Zurück-Wischen führt nicht aus der App ---------- */
let schutz = true, letzte = 0;
const hoppla = el("div", { class: "hoppla", role: "status", hidden: true }, [
  el("b", { text: "Hoppla!" }), el("span", { text: "Hier geht es nur mit Mama oder Papa weiter." }),
  el("button", { type: "button", text: "App verlassen", onclick: () => { schutz = false; hoppla.hidden = true; history.go(-2); setTimeout(() => { schutz = true; }, 8000); } }),
  el("button", { type: "button", class: "zu", "aria-label": "Schließen", text: "×", onclick: () => { hoppla.hidden = true; } })
]);
document.body.append(hoppla);
const merke = () => { try { history.pushState({ b: 1 }, ""); } catch (_) { /* egal */ } };
function verlassenSchutz() {
  try { history.replaceState({ b: 0 }, ""); } catch (_) { return; }
  merke();
  document.addEventListener("touchstart", (e) => { const t = e.touches[0]; if (t && !imEltern(e) && (t.clientX < 14 || t.clientX > innerWidth - 14) && e.cancelable && !e.target.closest("button")) e.preventDefault(); }, { passive: false });
  document.addEventListener("pointerdown", () => { const j = Date.now(); if (schutz && j - letzte > 2000) { letzte = j; merke(); } }, true);
  let t;
  window.addEventListener("popstate", () => { if (!schutz) return; merke(); hoppla.hidden = false; clearTimeout(t); t = setTimeout(() => { hoppla.hidden = true; }, 7000); });
}

/* ---------- Bausteine verbinden ---------- */
const welt = new Welt($("welt"), { einstellung, oeffne: (b) => leser.oeffne(b), memory: () => memory.oeffne(), eltern: oeffneEltern });
const leser = new Leser($("leser"), { einstellung, zuHause: () => zeigeWelt() });
const memory = new Memory($("memory"), { einstellung, zuHause: () => { if (wartet || neueVersion) zeigeWelt(); } });

async function buecher() {
  const l = (await alleBuecher()).filter((b) => b.aktiv !== false);
  // Jedes Buch bekommt sein eigenes Tier (bleibt für immer gleich)
  const belegt = new Set(l.map((b) => b.tier).filter(Boolean));
  let n = 0;
  for (const b of l) if (!b.tier) {
    b.tier = TIER_FOLGE.find((t) => !belegt.has(t)) || TIER_FOLGE[n++ % TIER_FOLGE.length];
    belegt.add(b.tier);
    await aendereBuch(b.id, { tier: b.tier });
  }
  return l;
}
let wartet = false;
async function zeigeWelt() {
  if (leser.offen || memory.offen) { wartet = true; return; }
  wartet = false;
  if (neueVersion) { location.reload(); return; }
  await welt.zeige(await buecher());
}

async function oeffneEltern() {
  const { Eltern } = await import("./eltern.js");
  new Eltern($("eltern"), { einstellung, fertig: () => zeigeWelt() }).tor();
}

/* ---------- Neue Version sofort zeigen (aber nie mitten in einem Buch oder Spiel) ---------- */
let neueVersion = false;
const frei = () => !leser.offen && !memory.offen && $("eltern").hidden;
function haltFrisch() {
  if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return;
  const sw = navigator.serviceWorker, hatte = !!sw.controller;
  sw.addEventListener("controllerchange", () => { if (!hatte || neueVersion) return; neueVersion = true; if (frei()) location.reload(); });
  sw.register("service-worker.js").then((r) => {
    let zuletzt = Date.now();
    document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - zuletzt > 60000) { zuletzt = Date.now(); r.update().catch(() => {}); } });
  }).catch(() => {});
}

/* ---------- Los ---------- */
async function start() {
  haltFrisch();
  verlassenSchutz();
  try {
    await einstellung.lade();
    await uebernimmAlte().catch((e) => console.warn("Übernahme:", e));
    await zeigeWelt();
    $("start").classList.add("weg");
    if (await gleicheAb()) await zeigeWelt();
  } catch (e) {
    console.error(e);
    $("startinfo").textContent = "Der Speicher auf diesem Gerät ist gerade nicht verfügbar. Bitte die App schließen und neu öffnen.";
    $("start").classList.remove("weg");
    return;
  }
  setTimeout(() => $("start").remove(), 700);
  bleibDa();
  ladeBilder().catch(() => {});
}
window.__app = { leser, welt, memory, einstellung };
start();
