/* Mitmach-Spiele in einer Szene:
   finde       – richtige Stelle antippen
   zaehle      – eine Stelle mehrmals (anzahl) oder mehrere Stellen (ziele) antippen, es wird mitgezählt
   reihenfolge – Stellen der Reihe nach antippen
   wische      – Decke wegwischen (Schaum, Nebel, Dunkelheit …)
   bringe      – Gegenstand zum Ziel ziehen (Antippen des Ziels geht auch)  */
import { el, tx, SYMBOL } from "./hilfe.js";
import { spiele } from "./klang.js";
import { sprich, still } from "./stimme.js";

export function baueSpiel(sp, a, leser) {
  const s = leser.sprache;
  const frage = tx(sp.frage, s);
  const spiel = { fertig: false, faengt: false, n: 0 };
  const knopf = el("button", { class: "frage", type: "button", onclick: () => spiel.frageVor() }, [el("span", { class: "fsymbol", svg: SYMBOL.hand }), el("span", { text: frage })]);
  a.frage.append(knopf);
  spiel.frageVor = () => { still(); sprich(frage, s); knopf.classList.remove("ruft"); void knopf.offsetWidth; knopf.classList.add("ruft"); setTimeout(() => spiel.hinweis(), 600); };
  const fertig = (x, y) => {
    spiel.fertig = true;
    spiel.faengt = false;
    knopf.classList.add("geschafft");
    knopf.firstChild.innerHTML = SYMBOL.ok;
    leser.geschafft(a, x, y);
  };
  const zahl = (n, x, y) => {
    const z = el("div", { class: "zahl", text: String(n), style: { left: x + "px", top: y + "px" } });
    z.addEventListener("animationend", () => z.remove());
    a.ebene.append(z);
    if (leser.einstellung.worte && !leser.liest) sprich(leser.zahl(n), s);
  };
  const ziel = (z) => ({ x: z[0], y: z[1], r: sp.r || 10 });
  const ART = {
    finde() {
      const z = { x: sp.x, y: sp.y, r: sp.r || 13 };
      spiel.tipp = (px, py) => {
        if (spiel.fertig || !leser.treffer(a, [z], px, py)) return false;
        const p = a.punkte.find((q) => Math.hypot(q.x - z.x, q.y - z.y) < 6) || z;
        leser.beruehre(a, { ...p, ton: sp.ton || p.ton || "stern", r: Math.max(p.r || 0, 8) }, { leise: true });
        fertig(...leser.ort(z.x, z.y, a));
        return true;
      };
      spiel.hinweis = () => leser.funkel(a, z, "ziel");
    },
    zaehle() {
      const viele = Array.isArray(sp.ziele) && sp.ziele.length;
      const ziele = viele ? sp.ziele.map(ziel) : [{ x: sp.x, y: sp.y, r: sp.r || 15 }];
      const noetig = Math.max(1, sp.anzahl || (viele ? ziele.length : 3));
      const weg = new Set();
      spiel.tipp = (px, py) => {
        if (spiel.fertig) return false;
        const z = leser.treffer(a, viele ? ziele.filter((q) => !weg.has(q)) : ziele, px, py);
        if (!z) return false;
        spiel.n++;
        const [x, y] = leser.ort(z.x, z.y, a);
        spiele(sp.ton || "_zaehl", spiel.n);
        leser.huepf(a, z, "huepft");
        a.teilchen.stoss("sterne", x, y, 8);
        if (viele) { weg.add(z); a.ebene.append(el("div", { class: "haken", text: String(spiel.n), style: { left: x + "px", top: y + "px" }, "data-x": z.x, "data-y": z.y })); }
        if (spiel.n >= noetig) { if (!viele) zahl(spiel.n, x, y); fertig(x, y); } else zahl(spiel.n, x, viele ? y - 20 : y);
        return true;
      };
      spiel.hinweis = () => ziele.filter((q) => !weg.has(q)).forEach((z, i) => setTimeout(() => leser.akt === a && leser.funkel(a, z, "ziel"), i * 160));
    },
    reihenfolge() {
      const ziele = (sp.ziele || []).map(ziel);
      spiel.tipp = (px, py) => {
        if (spiel.fertig) return false;
        const soll = ziele[spiel.n];
        if (!leser.treffer(a, [soll], px, py)) {
          if (!leser.treffer(a, ziele.slice(spiel.n), px, py)) return false;
          spiele("_daneben");
          leser.funkel(a, soll, "ziel");
          return true;
        }
        spiel.n++;
        const [x, y] = leser.ort(soll.x, soll.y, a);
        spiele(sp.ton || "_zaehl", spiel.n);
        leser.huepf(a, soll, "huepft");
        a.teilchen.stoss("sterne", x, y, 10);
        a.ebene.append(el("div", { class: "haken", text: String(spiel.n), style: { left: x + "px", top: y + "px" }, "data-x": soll.x, "data-y": soll.y }));
        if (spiel.n >= ziele.length) fertig(x, y);
        return true;
      };
      spiel.hinweis = () => ziele[spiel.n] && leser.funkel(a, ziele[spiel.n], "ziel");
    },
    wische() {
      const c = el("canvas", { class: "decke", "aria-hidden": "true" });
      a.bild.insertBefore(c, a.leinwand);
      spiel.faengt = true;
      const SP = 14, ZE = 12;
      let frei = new Set(), an = false, letzt = 0, lx = 0, ly = 0, x, w = 0, h = 0;
      spiel.ordne = () => {
        if (spiel.fertig) return;
        w = a.masse.bw; h = a.masse.bh;
        const d = Math.min(1.5, devicePixelRatio || 1);
        c.width = w * d; c.height = h * d;
        x = c.getContext("2d");
        x.setTransform(d, 0, 0, d, 0, 0);
        frei = new Set();
        maleDecke(x, w, h, sp.decke);
      };
      const rubbel = (px, py) => {
        const r = Math.max(34, Math.min(w, h) * 0.105);
        x.globalCompositeOperation = "destination-out";
        x.lineWidth = r * 2; x.lineCap = "round"; x.strokeStyle = "#000";
        x.beginPath(); x.moveTo(lx, ly); x.lineTo(px + 0.01, py); x.stroke();
        for (let t = 0; t <= 1; t += 0.25) {
          const qx = lx + (px - lx) * t, qy = ly + (py - ly) * t;
          for (let i = 0; i < SP; i++) for (let j = 0; j < ZE; j++) if (Math.hypot((i + 0.5) * w / SP - qx, (j + 0.5) * h / ZE - qy) < r) frei.add(i * 99 + j);
        }
        lx = px; ly = py;
        if (Math.random() < 0.25) a.teilchen.stoss(sp.decke === "schaum" ? "blasen" : "sterne", px, py, 2);
        const jetzt = performance.now();
        if (jetzt - letzt > 620) { letzt = jetzt; spiele(sp.ton || "pusten"); }
        if (frei.size > SP * ZE * 0.66 && !spiel.fertig) { c.classList.add("weg"); setTimeout(() => c.remove(), 700); fertig(w / 2, h / 2); }
      };
      const wo = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      c.addEventListener("pointerdown", (e) => { e.stopPropagation(); try { c.setPointerCapture(e.pointerId); } catch (_) { /* egal */ } an = true; [lx, ly] = wo(e); rubbel(lx, ly); leser.planeHinweis(); });
      c.addEventListener("pointermove", (e) => { if (an) rubbel(...wo(e)); });
      for (const t of ["pointerup", "pointercancel"]) c.addEventListener(t, (e) => { e.stopPropagation(); an = false; });
      spiel.tipp = () => false;
      spiel.hinweis = () => { const f = el("div", { class: "wischhand", svg: SYMBOL.hand }); f.addEventListener("animationend", () => f.remove()); a.ebene.append(f); };
    },
    bringe() {
      const ding = el("div", { class: "ding", text: sp.ding || "⭐" });
      const z = { x: sp.x, y: sp.y, r: sp.r || 15 };
      a.bild.append(ding);
      let haus = [0, 0], zieh = null;
      spiel.ordne = () => {
        if (spiel.fertig) return;
        const g = Math.max(74, Math.min(a.masse.bw, a.masse.bh) * 0.17);
        ding.style.setProperty("--g", g + "px");
        const [zx, zy] = leser.ort(z.x, z.y, a);
        // Startplatz: die freie Ecke, die am weitesten vom Ziel weg ist
        const ecken = [[g * 0.7, a.masse.bh - g * 0.7], [a.masse.bw - g * 0.7, a.masse.bh - g * 0.7]];
        haus = ecken.sort((p, q) => Math.hypot(q[0] - zx, q[1] - zy) - Math.hypot(p[0] - zx, p[1] - zy))[0];
        setz(...haus);
      };
      const setz = (x, y) => { ding.style.left = x + "px"; ding.style.top = y + "px"; };
      const ab = () => {
        const [zx, zy] = leser.ort(z.x, z.y, a);
        ding.classList.add("fliegt");
        setz(zx, zy);
        setTimeout(() => { ding.remove(); spiele(sp.ton || "plopp"); leser.huepf(a, z, "huepft"); fertig(zx, zy); }, 330);
      };
      ding.addEventListener("pointerdown", (e) => { if (spiel.fertig) return; e.stopPropagation(); e.preventDefault(); try { ding.setPointerCapture(e.pointerId); } catch (_) { /* egal */ } zieh = 1; spiel.faengt = true; ding.classList.add("gefasst"); ding.classList.remove("zurueck"); spiele("_tippen"); leser.planeHinweis(); });
      ding.addEventListener("pointermove", (e) => { if (!zieh) return; const r = a.bild.getBoundingClientRect(); setz(e.clientX - r.left, e.clientY - r.top); });
      const los = (e) => {
        if (!zieh) return;
        e.stopPropagation();
        zieh = null;
        ding.classList.remove("gefasst");
        setTimeout(() => { spiel.faengt = false; }, 50);
        const r = a.bild.getBoundingClientRect(), [zx, zy] = leser.ort(z.x, z.y, a);
        if (Math.hypot(e.clientX - r.left - zx, e.clientY - r.top - zy) < Math.max(70, (z.r / 100) * a.masse.w * 1.35)) { spiel.fertig = true; ab(); } else { ding.classList.add("zurueck"); setz(...haus); leser.funkel(a, z, "ziel"); }
      };
      ding.addEventListener("pointerup", los);
      ding.addEventListener("pointercancel", los);
      spiel.tipp = (px, py) => { if (spiel.fertig || !leser.treffer(a, [z], px, py)) return false; spiel.fertig = true; ab(); return true; };
      spiel.hinweis = () => { ding.classList.remove("winkt"); void ding.offsetWidth; ding.classList.add("winkt"); setTimeout(() => leser.akt === a && !spiel.fertig && leser.funkel(a, z, "ziel"), 500); };
    }
  };
  (ART[sp.art] || ART.finde)();
  // Häkchen beim Drehen des iPads mitnehmen
  const ordneAlt = spiel.ordne;
  spiel.ordne = () => { a.ebene.querySelectorAll(".haken").forEach((n) => { const [x, y] = leser.ort(+n.dataset.x, +n.dataset.y, a); n.style.left = x + "px"; n.style.top = y + "px"; }); if (ordneAlt) ordneAlt(); };
  return spiel;
}

/* ---------- Was weggewischt wird ---------- */
const DECKEN = {
  gewitter: { grund: "rgba(58,66,96,.55)", tupfen: ["#4A5378", "#5D678E", "#3C4466"], n: 46, r: [0.07, 0.15], deck: 0.9 },
  schaum: { grund: "rgba(255,255,255,.55)", tupfen: ["#FFFFFF", "#EAF7FD", "#D6EEFA"], n: 150, r: [0.03, 0.085], deck: 0.95, rand: "rgba(120,180,215,.5)" },
  matsch: { grund: "rgba(122,82,48,.28)", tupfen: ["#7A5230", "#8F6239", "#684325"], n: 42, r: [0.04, 0.12], deck: 0.92 },
  mehl: { grund: "rgba(255,255,255,.62)", tupfen: ["#FFFFFF", "#F6F1E7", "#FBF8F1"], n: 70, r: [0.05, 0.14], deck: 0.85 },
  rauch: { grund: "rgba(110,114,128,.5)", tupfen: ["#8B8F9E", "#A3A7B4", "#757A8B"], n: 60, r: [0.06, 0.15], deck: 0.82 },
  nebel: { grund: "rgba(236,243,250,.6)", tupfen: ["#FFFFFF", "#E8F0F8", "#DCE7F2"], n: 54, r: [0.07, 0.16], deck: 0.88 },
  schnee: { grund: "rgba(240,248,255,.6)", tupfen: ["#FFFFFF", "#EEF6FC"], n: 90, r: [0.03, 0.1], deck: 0.95 },
  dunkel: { grund: "rgba(14,18,52,.93)", tupfen: ["#FFE48A", "#FFFDF7"], n: 40, r: [0.002, 0.005], deck: 0.9 }
};
export const DECKEN_LISTE = Object.keys(DECKEN);
function maleDecke(x, w, h, art) {
  const d = DECKEN[art] || DECKEN.nebel, m = Math.min(w, h);
  x.globalCompositeOperation = "source-over";
  x.clearRect(0, 0, w, h);
  x.fillStyle = d.grund;
  x.fillRect(0, 0, w, h);
  let z = 7;                                   // fester Zufall → sieht beim Drehen gleich aus
  const r = () => (z = (z * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < d.n; i++) {
    const px = r() * w, py = r() * h, g = (d.r[0] + r() * (d.r[1] - d.r[0])) * m;
    x.globalAlpha = d.deck;
    x.fillStyle = d.tupfen[i % d.tupfen.length];
    x.beginPath();
    if (art === "schaum" || art === "dunkel" || art === "schnee") x.arc(px, py, g, 0, 7);
    else for (const [a, b, k] of [[0, 0, 1], [-0.85, 0.25, 0.7], [0.85, 0.2, 0.75], [0.35, -0.45, 0.72], [-0.4, -0.35, 0.66]]) { x.moveTo(px + a * g + k * g, py + b * g); x.arc(px + a * g, py + b * g, k * g, 0, 7); }
    x.fill();
    if (d.rand) { x.lineWidth = 1.5; x.strokeStyle = d.rand; x.stroke(); }
  }
  x.globalAlpha = 1;
}
