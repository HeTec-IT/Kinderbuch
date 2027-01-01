/* Der Erlebnis-Leser: eine Szene = ein großes lebendiges Bild + ein Zettel mit dem Text. */
import { el, tx, schlaf, klemme, wahl, SYMBOL, FLAGGE, halteKnopf } from "./hilfe.js";
import { bildAdresse, gibFrei, punkteVon, spielVon, aendereBuch, stimmenVon } from "./daten.js";
import { spiele } from "./klang.js";
import { sprich, spieleAufnahme, still, zahlwort } from "./stimme.js";
import { Teilchen } from "./teilchen.js";
import { baueSpiel } from "./spiele.js";
import { Blatt, klappGroesse } from "./blaettern.js";

/* Wie sich ein angetippter Gegenstand bewegt und was herausfliegt (je Klang) */
const BEWEGT = { donner: "zittert", sirene: "wackelt", hubschrauber: "schwebt", herz: "pocht", lachen: "wackelt", schnarchen: "pocht", auto: "zittert", feuer: "zittert", hm: "nickt", oh: "nickt", plapper: "nickt", wind: "schwebt", flugzeug: "schwebt", huiii: "schwebt", biene: "schwebt", klick: "pocht", stern: "dreht", zauber: "dreht", klopfen: "zittert", schnurren: "zittert", pups: "zittert", glocke: "wackelt", tuer: "wackelt" };
const FLIEGT = { kuss: "herzen", herz: "herzen", schnurren: "herzen", zauber: "sterne", stern: "sterne", tada: "konfetti", hurra: "konfetti", klatschen: "sterne", xylophon: "noten", melodie: "noten", spieluhr: "noten", glocke: "noten", vogel: "noten", wasser: "tropfen", platsch: "tropfen", regen: "tropfen", spuelung: "tropfen", plumps: "tropfen", blasen: "blasen", feuer: "funken", alarm: "funken", rakete: "funken", donner: "funken", pups: "rauch" };
const LOB = { de: ["Super!", "Toll gemacht!", "Prima!", "Genau!", "Klasse!", "Juhu!"], pt: ["Muito bem!", "Isso!", "Que legal!", "Parabéns!", "Oba!"] };
const WORT = {
  de: { vor: "Vorlesen lassen", selbst: "Selber lesen", nochmal: "Nochmal", welt: "In meine Welt", ende: "Ende", tipp: "Tippe auf das Ei!" },
  pt: { vor: "Ouvir a história", selbst: "Ler juntos", nochmal: "De novo", welt: "Para o meu mundo", ende: "Fim", tipp: "Toque no ovo!" }
};
const TIERE = {
  fuchs: ["ein Fuchs", "uma raposa", "fuchs"], hase: ["ein Hase", "um coelho", "hase"], igel: ["ein Igel", "um ouriço", "igel"], eule: ["eine Eule", "uma coruja", "eule"],
  schaf: ["ein Schaf", "uma ovelha", "schaf"], kuh: ["eine Kuh", "uma vaca", "kuh"], frosch: ["ein Frosch", "um sapo", "frosch"], ente: ["eine Ente", "um pato", "ente"],
  schwein: ["ein Schwein", "um porquinho", "schwein"], elefant: ["ein Elefant", "um elefante", "elefant"], katze: ["eine Katze", "um gato", "katze"], dino: ["ein Dino", "um dinossauro", "drache"]
};
export const TIER_FOLGE = ["dino", "fuchs", "schwein", "eule", "schaf", "elefant", "frosch", "ente", "hase", "igel", "kuh", "katze"];
export const tierWort = (t, s) => (TIERE[t] || TIERE.fuchs)[s === "pt" ? 1 : 0];
export const tierKlang = (t) => (TIERE[t] || TIERE.fuchs)[2];

export class Leser {
  constructor(wurzel, { zuHause, einstellung }) {
    this.w = wurzel;
    this.zuHause = zuHause;
    this.einstellung = einstellung;
    this.rahmen = el("div", { class: "rahmen" });
    this.heim = el("button", { class: "knopf heim", type: "button", "aria-label": "Zurück in die Welt (gedrückt halten)", "data-hinweis": "Gedrückt halten", svg: SYMBOL.haus });
    halteKnopf(this.heim, 700, () => this.schliesse());
    this.w.append(this.rahmen, this.heim);
    this.marke = 0;
    let t;
    new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => { if (!this.offen) return; this.ordne(); for (const v of this.vorrat.values()) if (v.a) this.ordne(v.a); }, 120); }).observe(wurzel);
    this.vorrat = new Map();       // Nachbarseiten, fertig aufgebaut und unsichtbar: nr → { p, a }
    this.hoereAufFinger();
    window.addEventListener("keydown", (e) => {
      if (!this.offen || e.target.closest("input,textarea")) return;
      if (e.key === "ArrowRight") this.gehe(1);
      if (e.key === "ArrowLeft") this.gehe(-1);
    });
  }

  get szenen() { return this.eintrag.buch.szenen; }
  sprachen() { const t = this.eintrag.buch.titel; return ["de", "pt"].filter((s) => typeof t === "object" && t[s]); }

  async oeffne(eintrag, { ab = 0 } = {}) {
    this.eintrag = eintrag;
    this.offen = true;
    this.sprache = this.sprachen().includes(this.einstellung.sprache) ? this.einstellung.sprache : "de";
    this.vorlesen = false;
    this.leereVorrat();
    this.urls = new Map();
    this.aufnahmen = new Set((await stimmenVon(eintrag.id).catch(() => [])).map((k) => k[1] + k[2]));
    this.w.hidden = false;
    this.w.style.setProperty("--buchfarbe", eintrag.buch.farbe || "#2F7FB8");
    this.nr = -1;
    await this.zeige(klemme(ab, 0, this.szenen.length), 0);
  }

  schliesse() {
    if (!this.offen) return;
    this.offen = false;
    this.marke++;
    still();
    this.ruhe();
    this.w.hidden = true;
    this.leereVorrat();
    this.akt = null;
    this.rahmen.replaceChildren();
    for (const u of this.urls.values()) u.then(gibFrei);
    this.urls = new Map();
    this.zuHause(this.eintrag);
  }

  /* ---------- Bilder (immer nur die Nachbarn im Speicher) ---------- */
  url(nr) {
    const b = nr === 0 ? this.eintrag.buch.cover : this.szenen[nr - 1];
    if (!b) return Promise.resolve("");
    if (!this.urls.has(nr)) this.urls.set(nr, bildAdresse(this.eintrag, b.bild));
    return this.urls.get(nr);
  }
  raeume() { for (const [n, u] of this.urls) if (Math.abs(n - this.nr) > 2) { this.urls.delete(n); u.then(gibFrei); } }

  gehe(d) {
    if (this.sperre || !this.offen) return;
    const n = this.nr + d;
    if (n < 0) return;
    if (n > this.szenen.length + 1) return;
    spiele("_blaettern");
    this.zeige(n, d);
  }

  /** Seite holen: entweder liegt sie schon bereit oder sie wird jetzt gebaut. */
  hole(nr) {
    let v = this.vorrat.get(nr);
    if (!v) {
      v = { a: null };
      this.vorrat.set(nr, v);
      v.p = (async () => {
        const a = nr > this.szenen.length ? this.baueEnde() : await this.baueSzene(nr);
        if (this.vorrat.get(nr) !== v || !this.offen) return null;      // inzwischen überholt
        // Liegt fertig gezeichnet unter der offenen Seite: beim Umblättern muss nichts mehr entstehen.
        a.falz = el("div", { class: "falz wartet " + (nr < this.nr ? "vorige" : "naechste") }, [a.el]);
        a.falz.inert = true;
        this.rahmen.append(a.falz);
        this.ordne(a);
        v.a = a;
        return a;
      })();
    }
    return v.p;
  }
  leereVorrat(behalte = () => false) {
    for (const [n, v] of this.vorrat) if (!behalte(n)) { this.vorrat.delete(n); if (v.a) v.a.falz.remove(); }
  }

  async zeige(nr, richtung) {
    const m = ++this.marke;
    this.sperre = true;
    still();
    this.ruhe();
    const neu = await this.hole(nr);
    if (m !== this.marke || !this.offen || !neu) return;
    const alt = this.akt;
    if (richtung && alt && alt.el.isConnected && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const vor = richtung > 0;
      const blatt = new Blatt(this.rahmen, vor ? alt : neu, vor ? neu : alt);
      if (!vor) blatt.setze(1);
      await blatt.fahre(vor ? 1 : 0, 900);
      if (m !== this.marke) { blatt.ende(); return; }
      this.ankunft(neu, m, blatt);
    } else this.ankunft(neu, m);
  }

  /** Die neue Seite liegt offen: alte weg, Leben an, Nachbarn vorbereiten. */
  async ankunft(neu, m, blatt) {
    const alt = this.akt;
    this.vorrat.delete(neu.nr);
    this.akt = neu;
    this.nr = neu.nr;
    // Erst die neue Seite nach oben, dann die alte weg – in einem Zug, ohne leeres Bild dazwischen
    neu.falz.className = "falz dran";
    neu.falz.inert = false;
    if (alt && alt !== neu) alt.falz.remove();
    if (blatt) blatt.ende();
    this.leereVorrat((n) => Math.abs(n - this.nr) === 1);
    this.sperre = false;
    this.raeume();
    const nr = this.nr, letzte = this.szenen.length;
    setTimeout(() => { if (m !== this.marke || !this.offen) return; if (nr <= letzte) this.hole(nr + 1).then(() => { if (m === this.marke && nr > 0) this.hole(nr - 1); }); else this.hole(nr - 1); }, 220);
    if (neu.ende) { neu.beginne(); return; }
    if (nr > (this.eintrag.weit || 0)) { this.eintrag.weit = nr; aendereBuch(this.eintrag.id, { weit: nr }).catch(() => {}); }
    neu.teilchen.stimmung(neu.daten.stimmung);
    this.planeHinweis(1500);
    if (nr > 0 && this.vorlesen) { await schlaf(350); if (m === this.marke) this.lies(); }
  }

  /* ---------- Szene ---------- */
  async baueSzene(nr) {
    const b = this.eintrag.buch;
    const titel = nr === 0;
    const d = titel ? { ...b.cover, titel: b.titel, text: b.untertitel, stimmung: "funken" } : { ...this.szenen[nr - 1] };
    d.spiel = spielVon(this.eintrag, nr);
    const s = this.sprache;
    const url = await this.url(nr);
    const img = new Image();
    img.src = url;
    img.alt = "";
    img.draggable = false;
    try { await img.decode(); } catch (_) { /* Platzhalter bleibt */ }
    const a = { nr, daten: d, punkte: punkteVon(this.eintrag, nr), gefunden: new Set(), verh: img.naturalWidth ? img.naturalWidth / img.naturalHeight : (d.breite || 1) / (d.hoehe || 1), url };
    let grund = "none";
    try {
      // winzig verkleinern und stufenweise vergrößern = weich verschwommen, ohne teuren Filter
      let c = img;
      for (const b of [14, 42, 126, 320]) {
        const n = el("canvas", { width: b, height: Math.max(6, Math.round(b / a.verh)) });
        const x = n.getContext("2d");
        x.imageSmoothingQuality = "high";
        x.drawImage(c, 0, 0, n.width, n.height);
        c = n;
      }
      grund = `url("${c.toDataURL("image/jpeg", 0.8)}")`;
    } catch (_) { /* dann einfarbig */ }
    const durch = new Image();
    durch.decoding = "sync";
    durch.src = url;
    durch.alt = "";
    try { await durch.decode(); } catch (_) { /* dann leere Rückseite */ }
    a.schein = el("div", { class: "b-schein" }, [durch]);
    a.bild = el("div", { class: "bild" }, [img]);
    a.leinwand = el("canvas", { class: "teilchen", "aria-hidden": "true" });
    a.ebene = el("div", { class: "ebene" });
    a.bild.append(a.ebene, a.leinwand);
    a.teilchen = new Teilchen(a.leinwand);
    a.zettel = titel ? this.baueTitel(d, s, a) : this.baueZettel(d, s, a);
    a.el = el("div", { class: "buehne" + (titel ? " titelseite" : ""), style: { "--bild": grund } }, [el("div", { class: "grund" }), a.bild, a.zettel]);
    if (!titel && d.spiel) a.spiel = baueSpiel(d.spiel, a, this);
    return a;
  }

  baueTitel(d, s, a) {
    const w = WORT[s];
    const ls = this.sprachen();
    const start = (vor) => { this.vorlesen = vor; spiele("tada"); this.gehe(1); };
    a.textfeld = el("div", { class: "text" }, [
      el("h1", { text: tx(d.titel, s) }),
      tx(d.text, s) ? el("p", { text: tx(d.text, s) }) : null
    ]);
    return el("div", { class: "zettel", lang: s === "pt" ? "pt-BR" : "de" }, [
      a.textfeld,
      el("div", { class: "fuss" }, [
        ls.length > 1 ? el("div", { class: "sprachen" }, ls.map((l) => el("button", {
          class: "flagge" + (l === s ? " an" : ""), type: "button", "aria-pressed": String(l === s), "aria-label": l === "de" ? "Deutsch" : "Português", svg: FLAGGE[l],
          onclick: () => { if (l === this.sprache) return; this.sprache = l; this.leereVorrat(); this.einstellung.setze("sprache", l); spiele("_tippen"); this.zeige(0, 0).then(() => sprich(tx(d.titel, l), l)); }
        }))) : null,
        el("button", { class: "breit tomate", type: "button", onclick: () => start(true) }, [el("span", { svg: SYMBOL.ton }), w.vor]),
        el("button", { class: "breit weiss", type: "button", onclick: () => start(false) }, [el("span", { svg: SYMBOL.buch }), w.selbst])
      ])
    ]);
  }

  baueZettel(d, s, a) {
    // Wörter einzeln, damit sie beim Vorlesen mitleuchten
    a.worte = [];
    let pos = 0;
    const worte = (t) => {
      const r = [];
      for (const w of t.split(/(\s+)/)) {
        if (w.trim()) { const sp = el("span", { text: w }); a.worte.push([pos, sp]); r.push(sp); } else r.push(w);
        pos += w.length;
      }
      return r;
    };
    const ti = tx(d.titel, s), te = tx(d.text, s), mi = tx(d.mitmachen, s);
    const teile = [];
    if (ti) { teile.push(el("h2", {}, worte(ti))); pos += 2; }
    if (te && !d.textVersteckt) for (const p of te.split("\n")) { teile.push(el("p", {}, worte(p))); pos += 1; }
    if (mi) teile.push(el("p", { class: "mitmachen" }, worte(mi)));
    a.sprechtext = [ti ? ti + ". " : "", te ? te.replace(/\n/g, " ") + (mi ? " " : "") : "", mi].join("");
    a.textfeld = el("div", { class: "text" }, teile);
    const hatTon = a.sprechtext.trim() || this.aufnahmen.has(a.nr + s);
    a.hoer = hatTon ? el("button", { class: "knopf gelb hoer", type: "button", "aria-label": "Vorlesen", svg: SYMBOL.ton, onclick: () => (this.liest ? (still(), this.fertigGelesen()) : this.lies()) }) : null;
    a.frage = el("div", { class: "frageplatz" });
    const anteil = a.nr / (this.szenen.length + 1);
    return el("div", { class: "zettel" + (a.sprechtext.trim() && !d.textVersteckt ? "" : " ohne-text"), lang: s === "pt" ? "pt-BR" : "de" }, [
      a.textfeld,
      el("div", { class: "fuss" }, [
        a.frage,
        el("div", { class: "knoepfe" }, [
          el("button", { class: "knopf klein weiss", type: "button", "aria-label": "Zurück", svg: SYMBOL.zurueck, onclick: () => this.gehe(-1) }),
          a.hoer,
          el("button", { class: "knopf gross gruen", type: "button", "aria-label": "Weiter", svg: SYMBOL.weiter, onclick: () => this.gehe(1) })
        ]),
        el("div", { class: "weg", "aria-hidden": "true" }, [
          el("img", { class: "schnecke", src: "img/schnecke.webp", alt: "", style: { left: `calc(${(anteil * 100).toFixed(1)}% - ${(anteil * 46).toFixed(0)}px)` } }),
          el("img", { class: "wegei", src: `img/${this.eintrag.fertig ? "tier-" + this.eintrag.tier : "ei-" + Math.min(3, Math.floor(anteil * 4))}.webp`, alt: "" })
        ])
      ])
    ]);
  }

  /* ---------- Anordnung: Bild so groß wie möglich, Zettel nur so groß, wie der Text es braucht ---------- */
  ordne(a = this.akt) {
    if (!a) return;
    const W = this.rahmen.clientWidth, H = this.rahmen.clientHeight;
    if (!W) return;
    for (const [k, v] of [["--W", W], ["--H", H], ["--S", klappGroesse(W, H)]]) this.rahmen.style.setProperty(k, v + "px");
    if (!a.bild) { a.teilchen.groesse(W, H); return; }
    const klein = Math.min(W, H) < 600;
    const wunsch = klein ? 17 : 21, max = klemme(Math.min(W, H) * 0.04, 19, 34);
    for (const mehr of [0, 0.05, 0.1, 0.15, 0.2]) if (this.stelle(a, W, H, mehr, wunsch, max)) break;
    a.teilchen.groesse(a.masse.bw, a.masse.bh);
    if (a.spiel && a.spiel.ordne) a.spiel.ordne();
  }

  /** So viel darf das Bild über den Rand ragen, ohne dass ein Tipp-Punkt verschwindet. */
  spielraum(a) {
    const sp = a.daten.spiel || {};
    const alle = [...a.punkte.map((p) => [p.x, p.y]), ...(sp.ziele || []), ...(sp.x !== undefined ? [[sp.x, sp.y]] : [])];
    let m = 8;
    for (const [x, y] of alle) m = Math.min(m, x, 100 - x, y, 100 - y);
    return 1 + klemme((m - 4.5) * 2, 0, 7) / 100;
  }

  stelle(a, W, H, zusatz, wunsch, maxSchrift) {
    const text = !a.zettel.classList.contains("ohne-text");
    const ueber = this.spielraum(a);
    const seite = klemme(W * ((H < 520 ? 0.4 : 0.285) + (text ? zusatz : 0)), text ? 250 : 130, text ? W * 0.55 : 470);
    const unten = text ? klemme(H * ((W < 560 ? 0.42 : 0.27) + zusatz), 190, H * 0.6) : 150;
    const pass = (bw, bh) => Math.min(Math.max(bw / a.verh, bh), Math.min(bw / a.verh, bh) * ueber);
    const h1 = pass(W - seite, H), h2 = pass(W, H - unten);
    const fl = (h, bw, bh) => Math.min(h * a.verh, bw) * Math.min(h, bh);
    const neben = W > H * 0.95 && fl(h1, W - seite, H) >= fl(h2, W, H - unten) * 0.9;
    const h = neben ? h1 : h2, w = h * a.verh;
    const feldW = neben ? W - seite : W, feldH = neben ? H : H - unten;
    const bw = Math.min(w, feldW), bh = Math.min(h, feldH);
    a.masse = { w, h, x: (bw - w) / 2, y: (bh - h) / 2, bw, bh };
    a.el.classList.toggle("neben", neben);
    a.el.classList.toggle("unten", !neben);
    a.el.classList.toggle("schwebt-frei", neben ? bh < H - 2 : bw < W - 2);
    Object.assign(a.bild.style, { left: (neben ? 0 : (W - bw) / 2) + "px", top: (neben ? (H - bh) / 2 : 0) + "px", width: bw + "px", height: bh + "px" });
    Object.assign(a.bild.firstChild.style, { left: a.masse.x + "px", top: a.masse.y + "px", width: w + "px", height: h + "px" });
    for (const k of ["left", "top", "width", "height"]) { a.schein.style[k] = a.bild.style[k]; a.schein.firstChild.style[k] = a.bild.firstChild.style[k]; }
    Object.assign(a.zettel.style, neben ? { left: bw + "px", top: "0px", width: W - bw + "px", height: H + "px" } : { left: "0px", top: bh + "px", width: W + "px", height: H - bh + "px" });
    // Schrift so groß, wie sie passt
    const t = a.textfeld, zuGross = () => t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1;
    let g = maxSchrift;
    t.classList.remove("rollt");
    t.style.fontSize = g + "px";
    while (g > 15 && zuGross()) { g -= 0.5; t.style.fontSize = g + "px"; }
    t.classList.toggle("rollt", zuGross());
    return !text || g >= wunsch;
  }

  /** Prozent im Bild → Pixel in der Bildfläche */
  ort(x, y, a = this.akt) { const m = a.masse; return [m.x + (x / 100) * m.w, m.y + (y / 100) * m.h]; }

  /* ---------- Finger ---------- */
  hoereAufFinger() {
    const r = this.rahmen;
    let s = null;
    r.addEventListener("pointerdown", (e) => {
      if (s || this.sperre || !this.akt || (e.pointerType === "mouse" && e.button)) return;
      s = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), lx: e.clientX, lt: performance.now(), v: 0, a: this.akt, bild: !!this.akt.bild && this.akt.bild.contains(e.target) };
    });
    r.addEventListener("pointermove", (e) => {
      if (!s || e.pointerId !== s.id) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y, jetzt = performance.now();
      if (jetzt > s.lt) { s.v = 0.6 * s.v + 0.4 * ((e.clientX - s.lx) / (jetzt - s.lt)); s.lx = e.clientX; s.lt = jetzt; }
      if (!s.zug) {
        if (this.akt !== s.a || this.sperre || Math.abs(dx) < 20 || Math.abs(dx) < Math.abs(dy) * 1.1) return;
        s.zug = this.beginneZug(dx < 0 ? 1 : -1, s);
        if (!s.zug) return;
        try { r.setPointerCapture(s.id); } catch (_) { /* egal */ }
      }
      s.zug.folge(dx, dy);
    });
    const los = (e) => {
      if (!s || e.pointerId !== s.id) return;
      const q = s;
      s = null;
      const weg = e.type === "pointercancel";
      if (q.zug) { q.zug.los(performance.now() - q.lt > 90 ? 0 : q.v, weg); return; }   // stehen geblieben = kein Schwung
      if (weg || this.sperre || this.akt !== q.a) return;
      const dx = e.clientX - q.x, dy = e.clientY - q.y;
      // Schneller Wisch, bevor die Nachbarseite bereit war
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4 && performance.now() - q.t < 900) { this.gehe(dx < 0 ? 1 : -1); return; }
      if (!q.bild || Math.hypot(dx, dy) > 24) return;
      const b = q.a.bild.getBoundingClientRect();
      this.tipp(q.a, e.clientX - b.left, e.clientY - b.top);
    };
    r.addEventListener("pointerup", los);
    r.addEventListener("pointercancel", los);
  }

  /** Die Seite hängt am Finger. d = 1 vorwärts, -1 zurück */
  beginneZug(d, s) {
    const v = this.vorrat.get(this.nr + d), akt = this.akt;
    if (!v || !v.a) return null;
    const neu = v.a, q = this.rahmen.getBoundingClientRect(), W = q.width;
    this.sperre = true;
    clearTimeout(this.ht);
    akt.teilchen.pause(true);
    const blatt = new Blatt(this.rahmen, d > 0 ? akt : neu, d > 0 ? neu : akt, s.y - q.top < q.height * 0.35);
    const sx = s.x - q.left;
    // Weg der Ecke passend zum Platz, den der Finger noch hat
    const mal = klemme((1.9 * W) / Math.max(1, d > 0 ? sx - W * 0.1 : W * 0.9 - sx), 1.2, 2.4);
    const folge = (dx, dy) => {
      const weg = Math.max(0, -d * dx - 20) * mal;
      blatt.fuehre(Math.acos(klemme((d > 0 ? W - weg : weg - W) / W, -1, 1)) / Math.PI, klemme(dy, -q.height * 0.3, q.height * 0.3) * 0.5);
    };
    if (d < 0) blatt.setze(1);
    const los = async (tempo, abbruch) => {
      const stand = d > 0 ? blatt.t : 1 - blatt.t, schwung = -d * tempo;
      const fertig = !abbruch && schwung > -0.3 && (stand > 0.35 || schwung > 0.3);
      const m = fertig ? ++this.marke : this.marke;
      if (fertig) { still(); this.ruhe(); spiele("_blaettern"); }
      const ziel = fertig === d > 0 ? 1 : 0;
      await blatt.fahre(ziel, 220 + 480 * Math.abs(ziel - blatt.t), false);
      if (m !== this.marke || !this.offen) { blatt.ende(); return; }
      if (fertig) { this.ankunft(neu, m, blatt); return; }
      blatt.ende();
      akt.teilchen.pause(false);
      this.sperre = false;
      this.planeHinweis();
    };
    return { folge, los };
  }

  /** Nächster Treffer aus einer Liste {x,y,r}; kleine Ziele werden für Kinderfinger größer. */
  treffer(a, liste, px, py) {
    let best = null, bd = Infinity;
    for (const p of liste) {
      const [x, y] = this.ort(p.x, p.y, a);
      const d = Math.hypot(px - x, py - y), r = Math.max(36, ((p.r || 10) / 100) * a.masse.w);
      if (d <= r && d / r < bd) { bd = d / r; best = p; }
    }
    return best;
  }

  tipp(a, px, py) {
    this.planeHinweis();
    if (a.spiel && a.spiel.tipp(px, py)) return;
    const p = this.treffer(a, a.punkte, px, py);
    if (p) return this.beruehre(a, p);
    spiele("_tippen");
    a.teilchen.stoss("sterne", px, py, 5);
  }

  beruehre(a, p, { leise = false } = {}) {
    const [x, y] = this.ort(p.x, p.y, a);
    spiele(p.ton || "zauber");
    a.teilchen.stoss(FLIEGT[p.ton] || "sterne", x, y, 14);
    this.huepf(a, p, BEWEGT[p.ton] || "huepft");
    const wort = tx(p.wort, this.sprache);
    if (wort && !leise) {
      this.wortblase(a, p, x, y, wort);
      if (!this.liest && this.einstellung.worte) { clearTimeout(this.wt); this.wt = setTimeout(() => { if (this.akt === a && !this.liest) sprich(wort, this.sprache); }, 480); }
    }
    const i = a.punkte.indexOf(p);
    if (i >= 0 && !a.gefunden.has(i)) a.gefunden.add(i);
  }

  /** Der Bildausschnitt rund um den Punkt wird „lebendig“. */
  huepf(a, p, art) {
    const m = a.masse, [x, y] = this.ort(p.x, p.y, a), r = Math.max(30, ((p.r || 10) / 100) * m.w) * 1.35;
    const n = el("div", { class: "lebt " + art, style: { left: x - r + "px", top: y - r + "px", width: 2 * r + "px", height: 2 * r + "px", backgroundImage: `url("${a.url}")`, backgroundSize: `${m.w}px ${m.h}px`, backgroundPosition: `${m.x - x + r}px ${m.y - y + r}px` } });
    n.addEventListener("animationend", () => n.remove());
    a.ebene.append(n);
  }

  wortblase(a, p, x, y, wort) {
    a.ebene.querySelectorAll(".wort").forEach((n) => n.remove());
    const andere = this.sprachen().find((l) => l !== this.sprache);
    const zwei = andere && typeof p.wort === "object" ? p.wort[andere] : "";
    const n = el("div", { class: "wort" }, [el("b", { text: wort }), zwei && zwei !== wort ? el("i", { text: zwei }) : null]);
    a.ebene.append(n);
    const b = n.offsetWidth / 2 + 8, oben = y - ((p.r || 10) / 100) * a.masse.w * 0.9;
    const ty = klemme(oben, n.offsetHeight + 8, a.masse.bh - 8);
    const eck = a.bild.offsetLeft < 80 && a.bild.offsetTop + ty < 150 ? 84 - a.bild.offsetLeft : 0;   // nicht unter den Haus-Knopf
    n.style.left = klemme(x, b + eck, Math.max(b + eck, a.masse.bw - b - 14)) + "px";
    n.style.top = ty + "px";
    setTimeout(() => n.classList.add("weg"), 1700);
    setTimeout(() => n.remove(), 2050);
  }

  geschafft(a, x, y) {
    spiele("_geschafft");
    a.teilchen.stoss("konfetti", x, y, 46);
    const lob = wahl(LOB[this.sprache] || LOB.de);
    clearTimeout(this.wt);
    if (!this.liest && this.einstellung.worte) setTimeout(() => { if (this.akt === a) sprich(lob, this.sprache, { hoehe: 1.2 }); }, 650);
  }

  /* ---------- Hinweise, wenn eine Weile nichts passiert ---------- */
  planeHinweis(ms = 8000) {
    clearTimeout(this.ht);
    const a = this.akt;
    if (!a || !a.punkte) return;
    this.ht = setTimeout(() => {
      if (this.akt !== a || !this.offen) return;
      const spielDran = a.spiel && !a.spiel.fertig && a.erst;
      a.erst = true;
      if (spielDran) { if (!this.liest) a.spiel.hinweis(); }
      else if (!(a.spiel && a.spiel.faengt)) a.punkte.forEach((p, i) => { if (!a.gefunden.has(i)) setTimeout(() => { if (this.akt === a) this.funkel(a, p); }, i * 300); });
      this.planeHinweis();
    }, ms);
  }
  funkel(a, p, art = "") {
    const [x, y] = this.ort(p.x, p.y, a);
    const n = el("div", { class: "funkel " + art, style: { left: x + "px", top: y + "px", "--r": Math.max(36, ((p.r || 10) / 100) * a.masse.w) + "px" } });
    n.addEventListener("animationend", () => n.remove());
    a.ebene.append(n);
  }
  ruhe() { clearTimeout(this.ht); clearTimeout(this.wt); this.liest = false; if (this.akt && this.akt.teilchen) this.akt.teilchen.ende(); }

  /* ---------- Vorlesen ---------- */
  async lies() {
    const a = this.akt, s = this.sprache;
    if (!a || !a.zettel) return;
    this.liest = true;
    clearTimeout(this.wt);
    a.zettel.classList.add("liest");
    if (a.hoer) a.hoer.innerHTML = SYMBOL.stopp;
    const mark = (pos) => {
      if (this.akt !== a) return;
      let n = null;
      for (const [p, sp] of a.worte) { if (p <= pos) n = sp; else break; }
      a.textfeld.querySelectorAll(".jetzt").forEach((x) => x.classList.remove("jetzt"));
      if (n) { n.classList.add("jetzt"); if (a.textfeld.classList.contains("rollt")) n.scrollIntoView({ block: "center", behavior: "smooth" }); }
    };
    const m = this.marke;
    const auf = this.aufnahmen.has(a.nr + s) && (await spieleAufnahme(this.eintrag.id, a.nr, s));
    if (!auf && m === this.marke && this.liest) await sprich(a.sprechtext, s, { onWort: mark });
    if (m === this.marke) {
      const war = this.liest;
      this.fertigGelesen();
      if (war && a.spiel && !a.spiel.fertig && this.vorlesen) { await schlaf(300); if (m === this.marke) a.spiel.frageVor(); }
    }
  }
  fertigGelesen() {
    this.liest = false;
    const a = this.akt;
    if (!a || !a.textfeld) return;
    a.zettel.classList.remove("liest");
    a.textfeld.querySelectorAll(".jetzt").forEach((x) => x.classList.remove("jetzt"));
    if (a.hoer) a.hoer.innerHTML = SYMBOL.ton;
  }

  /* ---------- Ende: das Ei schlüpft ---------- */
  baueEnde() {
    const s = this.sprache, w = WORT[s], e = this.eintrag, schon = e.fertig;
    const tier = e.tier || TIER_FOLGE[0];
    const a = { nr: this.szenen.length + 1, daten: {}, ende: true };
    const sag = el("p", { class: "endewort", "aria-live": "polite" });
    const nest = el("button", { class: "nest", type: "button", "aria-label": w.tipp });
    const knoepfe = el("div", { class: "endeknoepfe", hidden: true }, [
      el("button", { class: "breit weiss", type: "button", onclick: () => { this.zeige(0, -1); } }, [el("span", { svg: SYMBOL.nochmal }), w.nochmal]),
      el("button", { class: "breit tomate", type: "button", onclick: () => this.schliesse() }, [el("span", { svg: SYMBOL.haus }), w.welt])
    ]);
    const leinwand = el("canvas", { class: "teilchen", "aria-hidden": "true" });
    a.el = el("div", { class: "buehne ende" }, [el("div", { class: "strahlen" }), leinwand, el("h2", { text: w.ende }), nest, sag, knoepfe]);
    a.teilchen = new Teilchen(leinwand);
    const mitte = () => { const r = nest.getBoundingClientRect(), q = a.el.getBoundingClientRect(); return [r.left - q.left + r.width / 2, r.top - q.top + r.height / 2]; };
    let n = 0;
    const da = (neu) => {
      nest.classList.add("geschluepft");
      nest.setAttribute("aria-label", tierWort(tier, s));
      const wort = tierWort(tier, s);
      sag.textContent = s === "pt" ? (neu ? `Olha só: ${wort}! Agora mora no seu mundo.` : `${wort[0].toUpperCase() + wort.slice(1)} está feliz em ver você!`) : (neu ? `Hurra, ${wort}! Ab jetzt wohnt ${/^eine /.test(wort) ? "sie" : /Schaf|Schwein/.test(wort) ? "es" : "er"} in deiner Welt.` : `${wort[0].toUpperCase() + wort.slice(1)} freut sich, dass du da bist!`);
      spiele(tierKlang(tier));
      a.teilchen.stoss("konfetti", ...mitte(), 70);
      setTimeout(() => { spiele("tada"); sprich(sag.textContent, s); }, 900);
      knoepfe.hidden = false;
    };
    const bild = (k) => nest.replaceChildren(...(k === "tier" ? [el("img", { class: "unten", src: "img/ei-unten.webp", alt: "" }), el("img", { class: "tier", src: `img/tier-${tier}.webp`, alt: "" }), el("img", { class: "oben", src: "img/ei-oben.webp", alt: "" })] : [el("img", { class: "ei", src: `img/ei-${k}.webp`, alt: "" })]));
    if (schon) bild("tier"); else { bild(1); sag.textContent = w.tipp; }
    a.beginne = () => setTimeout(() => { if (this.akt !== a) return; if (schon) da(false); else if (n === 0) sprich(w.tipp, s); }, 500);
    nest.addEventListener("click", () => {
      if (nest.classList.contains("geschluepft")) { spiele(tierKlang(tier)); a.teilchen.stoss("herzen", ...mitte(), 10); nest.classList.remove("freut"); void nest.offsetWidth; nest.classList.add("freut"); return; }
      n++;
      a.teilchen.stoss("sterne", ...mitte(), 10);
      nest.classList.remove("freut"); void nest.offsetWidth; nest.classList.add("freut");
      if (n < 3) { spiele("_ei"); bild(n + 1); return; }
      spiele("_ei");
      bild("tier");
      e.fertig = true;
      aendereBuch(e.id, { fertig: true, tier, weit: this.szenen.length }).catch(() => {});
      setTimeout(() => da(true), 350);
    });
    return a;
  }

  zahl(n) { return zahlwort(n, this.sprache); }
}
