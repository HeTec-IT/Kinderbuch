/* Vorlesen: zuerst Papas/Mamas Aufnahme, sonst die Stimme des Geräts. */
import { holeStimme } from "./daten.js";
import { spielePuffer } from "./klang.js";

const LANG = { de: "de-DE", pt: "pt-BR" };
let laeuft = null;      // { stopp }
let tempo = 0.92;
let lauter = 1;

export const setzeTempo = (t) => { tempo = t; };
export const setzeStimmeLaut = (v) => { lauter = v; };
export const kannSprechen = () => "speechSynthesis" in window;

function besteStimme(sprache) {
  const l = LANG[sprache] || sprache;
  const v = speechSynthesis.getVoices().filter((x) => x.lang.replace("_", "-").toLowerCase().startsWith(l.toLowerCase()) || x.lang.slice(0, 2).toLowerCase() === l.slice(0, 2));
  const punkte = (x) => (/premium|enhanced|erweitert/i.test(x.name + x.voiceURI) ? 4 : 0) + (x.lang.replace("_", "-") === l ? 3 : 0) + (/anna|luciana|petra|helena|siri/i.test(x.name) ? 2 : 0) + (x.localService ? 1 : 0);
  return v.sort((a, b) => punkte(b) - punkte(a))[0] || null;
}
if (kannSprechen()) { try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => {}; } catch (_) { /* egal */ } }

export function still() {
  if (laeuft) { const l = laeuft; laeuft = null; l.stopp(); }
  if (kannSprechen()) try { speechSynthesis.cancel(); } catch (_) { /* egal */ }
}
export const spricht = () => !!laeuft;

/** Text sprechen. onWort(Zeichenposition) für das Mitmarkieren. Promise endet, wenn fertig/abgebrochen. */
export function sprich(text, sprache = "de", { onWort, hoehe = 1.06 } = {}) {
  still();
  if (!kannSprechen() || !text || lauter === 0) return Promise.resolve(false);
  return new Promise((ok) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANG[sprache] || sprache;
    const st = besteStimme(sprache);
    if (st) u.voice = st;
    u.rate = tempo;
    u.pitch = hoehe;
    u.volume = lauter;
    let fertig = false;
    const ende = (erg) => { if (fertig) return; fertig = true; clearTimeout(wache); if (laeuft && laeuft.u === u) laeuft = null; ok(erg); };
    // Sicherheitsnetz: manche Geräte melden das Ende nicht
    const wache = setTimeout(() => ende(false), 4000 + text.length * 130);
    if (onWort) u.onboundary = (e) => { if (!e.name || e.name === "word") onWort(e.charIndex); };
    u.onend = () => ende(true);
    u.onerror = () => ende(false);
    laeuft = { u, stopp: () => ende(false) };
    speechSynthesis.speak(u);
  });
}

/** Aufnahme abspielen, falls vorhanden. Gibt false zurück, wenn es keine gibt. */
export async function spieleAufnahme(id, szene, sprache) {
  const blob = await holeStimme(id, szene, sprache).catch(() => null);
  if (!blob) return false;
  still();
  const marke = {};
  laeuft = { marke, stopp: () => {} };
  const p = await spielePuffer(await blob.arrayBuffer()).catch(() => null);
  if (!laeuft || laeuft.marke !== marke) { if (p) p.stopp(); return true; }   // inzwischen weitergeblättert
  if (p) {
    laeuft = { marke, stopp: p.stopp };
    await p.ende;
    if (laeuft && laeuft.marke === marke) laeuft = null;
    return true;
  }
  // Ersatz, falls das Gerät das Format nicht direkt lesen kann
  const url = URL.createObjectURL(blob);
  const a = new Audio(url);
  a.volume = lauter;
  return new Promise((ok) => {
    const ende = () => { a.pause(); URL.revokeObjectURL(url); if (laeuft && laeuft.a === a) laeuft = null; ok(true); };
    laeuft = { a, stopp: ende };
    a.onended = ende;
    a.onerror = ende;
    a.play().catch(ende);
  });
}

const ZAHL = { de: ["", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn"], pt: ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"] };
export const zahlwort = (n, s) => (ZAHL[s] || ZAHL.de)[n] || String(n);
