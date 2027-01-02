/* Memory-Haus: 15 Eier zum Kaputtmachen. In 14 sitzen Tierchen, immer zwei gleiche. Wer ein Paar findet, darf es behalten.
   Passen zwei nicht zusammen, gehen sie wieder zu (mit einem Riss, damit man sieht: hier war ich schon),
   und jedes Mal kann man ganz kurz in alle Eier schauen und sich die Tiere merken.
   Im 15. Ei steckt der Zauberstern: Auch er lässt kurz in alle Eier schauen.
   Jede Runde bringt andere Tiere: Alle Tiere liegen gemischt auf einem Stapel, von dem gezogen wird. Erst wenn er leer ist,
   wird neu gemischt. Der Stapel bleibt gespeichert, auch wenn die App geschlossen wird. */
import { el, SYMBOL, halteKnopf } from "./hilfe.js";
import { spiele } from "./klang.js";
import { Teilchen } from "./teilchen.js";
import { wert, setzeWert } from "./daten.js";
import { TIERE, TIER_FOLGE, NEUERE, tierKlang, tierWort, aehnlich } from "./tiere.js";

const PAARE = 7;
const KNACK = 130;          // ms zwischen zwei Rissen
const ANSEHEN = 1100;       // so lange bleiben zwei verschiedene Tiere offen
const GUCKEN = 1900;        // danach sind so lange alle Tiere zu sehen

const misch = (l) => { for (let i = l.length - 1; i > 0; i--) { const k = (Math.random() * (i + 1)) | 0; [l[i], l[k]] = [l[k], l[i]]; } return l; };

export class Memory {
  constructor(wurzel, { zuHause, einstellung }) {
    this.w = wurzel;
    this.zuHause = zuHause;
    this.einstellung = einstellung;
    this.offen = false;
    this.eier = [];
    this.gitter = el("div", { class: "mgitter" });
    const leinwand = el("canvas", { class: "teilchen", "aria-hidden": "true" });
    this.teilchen = new Teilchen(leinwand);
    this.nochmal = el("button", { class: "breit tomate mnochmal", type: "button", hidden: true, onclick: () => { spiele("huiii"); this.neu(); } });
    const heim = el("button", { class: "knopf heim", type: "button", "aria-label": "Zurück in die Welt (gedrückt halten)", "data-hinweis": "Gedrückt halten", svg: SYMBOL.haus });
    halteKnopf(heim, 700, () => this.schliesse());
    this.w.append(this.gitter, leinwand, this.nochmal, heim);
    window.addEventListener("resize", () => this.miss());
    // Beim allerersten Mal kommen die neueren Tiere zuerst
    this.letzte = [];
    this.stapel = [...misch([...NEUERE]), ...misch(TIER_FOLGE.filter((t) => !NEUERE.includes(t)))];
    this.bereit = wert("memoryStapel", null).then((m) => { if (m) { this.stapel = m.stapel.filter((t) => TIERE[t]); this.letzte = m.letzte; } }).catch(() => {});
  }

  async oeffne() {
    await this.bereit;
    this.offen = true;
    this.w.hidden = false;
    this.teilchen.an = true;
    this.miss();
    this.neu();
  }
  schliesse() {
    if (!this.offen) return;
    this.offen = false;
    clearTimeout(this.wt);
    this.teilchen.ende();
    this.w.hidden = true;
    this.zuHause();
  }
  miss() { if (this.offen) this.teilchen.groesse(this.w.clientWidth, this.w.clientHeight); }

  /** Die nächsten Tiere vom Stapel, ohne Verwechslungsgefahr (nicht Pferd und Zebra zusammen) */
  ziehe(n) {
    const da = [];
    const nimm = (streng) => {
      this.stapel = this.stapel.filter((t) => {
        if (da.length >= n || da.includes(t) || (streng && da.some((x) => aehnlich(x, t)))) return true;
        da.push(t);
        return false;
      });
    };
    nimm(true);
    if (da.length < n) {       // Stapel (fast) leer: neu mischen und unten anlegen, die Tiere der letzten Runde ganz nach unten
      const frei = misch(TIER_FOLGE.filter((t) => !da.includes(t) && !this.stapel.includes(t)));
      this.stapel.push(...frei.filter((t) => !this.letzte.includes(t)), ...frei.filter((t) => this.letzte.includes(t)));
      nimm(true);
      nimm(false);
    }
    this.letzte = da;
    setzeWert("memoryStapel", { stapel: this.stapel, letzte: da }).catch(() => {});
    return da;
  }

  /** Neue Runde: 7 Paare und ein Stern, gut gemischt */
  neu() {
    for (const e of this.eier) clearTimeout(e.t);
    clearTimeout(this.zt);
    clearTimeout(this.gt);
    const s = this.einstellung.sprache;
    const tiere = this.ziehe(PAARE);
    this.fertig = false;
    this.auf = [];            // offene Eier, die noch kein Paar sind (höchstens zwei)
    this.runde = (this.runde || 0) + 1;
    this.nochmal.hidden = true;
    this.nochmal.replaceChildren(el("span", { svg: SYMBOL.nochmal }), s === "pt" ? "De novo" : "Nochmal");
    this.w.classList.remove("jubel");
    this.eier = misch([...tiere, ...tiere, "stern"]).map((art, i) => this.baue(art, i));
    this.gitter.replaceChildren(...this.eier.map((e) => e.el));
    this.winke();
  }

  baue(art, i) {
    const bild = (klasse, datei) => el("img", { class: klasse, src: `img/${datei}.webp`, alt: "", draggable: false });
    const e = { art, stand: "zu", gesehen: false, risse: 0 };
    e.ganz = bild("mganz", "ei-0");
    e.el = el("button", { class: "mei", type: "button", "aria-label": "Ei", style: { "--i": i } }, [
      el("span", { class: "mloch" }), bild("mtier", "tier-" + art), bild("munten", "ei-unten"), bild("moben", "ei-oben"), e.ganz, bild("mnest", "nest"),
      // zum Mitlernen: der Name auf brasilianischem Portugiesisch, nur solange das Tier zu sehen ist
      el("span", { class: "mname", lang: "pt-BR", "aria-hidden": "true", text: art === "stern" ? "uma estrela" : tierWort(art, "pt") })
    ]);
    e.el.addEventListener("click", () => this.tippe(e));
    return e;
  }

  ort(e) { const r = e.el.getBoundingClientRect(), q = this.w.getBoundingClientRect(); return [r.left - q.left + r.width / 2, r.top - q.top + r.height * 0.45]; }
  stand(e, s) { e.stand = s; e.el.dataset.stand = s; }
  wackel(e, k = "wackelt") { e.el.classList.remove("wackelt", "huepft"); void e.el.offsetWidth; e.el.classList.add(k); }
  risse(e, n) { e.risse = n; e.ganz.src = `img/ei-${n}.webp`; }

  tippe(e) {
    this.winke();
    if (e.stand === "gefunden") { spiele(e.art === "stern" ? "stern" : tierKlang(e.art)); this.wackel(e, "huepft"); this.teilchen.stoss(e.art === "stern" ? "sterne" : "herzen", ...this.ort(e), 5); return; }
    if (e.stand !== "zu") { this.wackel(e); return; }
    if (this.auf.length >= 2) {
      if (this.auf.some((x) => x.stand !== "offen")) { this.wackel(e); return; }     // das zweite Ei knackt gerade noch
      this.zu();                                                                      // ungeduldig? Dann gehen die beiden eben gleich zu.
    }
    clearTimeout(e.t);
    this.auf.push(e);
    this.stand(e, "knackt");
    e.el.classList.remove("zugeht", "guckt");
    const knack = (n) => {
      spiele("_ei");
      this.risse(e, n);
      this.wackel(e);
      this.teilchen.stoss("schalen", ...this.ort(e), 4);
      if (navigator.vibrate) try { navigator.vibrate(18); } catch (_) { /* egal */ }
      e.t = setTimeout(() => (n < 3 ? knack(n + 1) : this.platzt(e)), KNACK);
    };
    knack(Math.min(3, e.risse + 1));
  }

  platzt(e) {
    this.stand(e, "offen");
    e.gesehen = true;
    spiele("_ei");
    this.teilchen.stoss("schalen", ...this.ort(e), 18);
    e.el.setAttribute("aria-label", e.art === "stern" ? "Stern" : tierWort(e.art, this.einstellung.sprache));
    if (e.art === "stern") { this.auf = this.auf.filter((x) => x !== e); this.stern(e); return; }
    setTimeout(() => spiele(tierKlang(e.art)), 140);
    const [a, b] = this.auf;
    if (!b || a.stand !== "offen" || b.stand !== "offen") return;
    if (a.art !== b.art) { this.zt = setTimeout(() => this.zu(), ANSEHEN); return; }
    this.auf = [];
    for (const x of [a, b]) this.stand(x, "gefunden");
    const r = this.runde;
    setTimeout(() => {
      if (r !== this.runde) return;
      spiele("_geschafft");
      for (const x of [a, b]) { this.wackel(x, "huepft"); this.teilchen.stoss("herzen", ...this.ort(x), 12); this.teilchen.stoss("konfetti", ...this.ort(x), 14); }
      this.pruefe();
    }, 620);
  }

  /** Falsches Paar: Die beiden gehen wieder zu, dann kurz in alle Eier gucken. */
  zu() {
    clearTimeout(this.zt);
    if (!this.auf.length) return;
    for (const e of this.auf) {
      this.stand(e, "zu");
      this.risse(e, 1);
      e.el.setAttribute("aria-label", "Ei");
      e.el.classList.add("zugeht");
      e.t = setTimeout(() => e.el.classList.remove("zugeht"), 420);
    }
    spiele("plopp");
    this.auf = [];
    this.gucke();
  }

  /** Ganz kurz alle Tiere in den geschlossenen Eiern zeigen */
  gucke() {
    clearTimeout(this.gt);
    for (const e of this.eier) if (e.stand === "zu") { e.gesehen = true; e.el.classList.add("guckt"); }
    this.gt = setTimeout(() => this.eier.forEach((e) => e.el.classList.remove("guckt")), GUCKEN);
  }

  /** Zauberstern: einmal in alle Eier gucken */
  stern(e) {
    const r = this.runde;
    this.stand(e, "gefunden");
    spiele("zauber");
    this.teilchen.stoss("sterne", ...this.ort(e), 30);
    setTimeout(() => {
      if (r !== this.runde) return;
      this.gucke();
      this.pruefe();
    }, 650);
  }

  pruefe() {
    if (this.fertig || this.eier.some((e) => e.stand !== "gefunden")) return;
    this.fertig = true;
    clearTimeout(this.wt);
    const r = this.runde, dran = (ms, f) => setTimeout(() => { if (r === this.runde && this.offen) f(); }, ms);
    dran(500, () => {
      this.w.classList.add("jubel");
      spiele("tada");
      const w = this.w.clientWidth, h = this.w.clientHeight;
      for (const x of [0.2, 0.5, 0.8]) this.teilchen.stoss("konfetti", w * x, h * 0.4, 50);
    });
    // Tierkonzert
    misch([...new Set(this.eier.map((e) => e.art).filter((a) => a !== "stern"))]).forEach((a, i) => dran(1500 + i * 330, () => spiele(tierKlang(a))));
    dran(2300, () => { this.nochmal.hidden = false; });
  }

  /** Passiert eine Weile nichts, wackelt ein Ei: das passende, wenn es schon einmal offen war, sonst irgendeines. */
  winke() {
    clearTimeout(this.wt);
    if (!this.offen || this.fertig) return;
    this.wt = setTimeout(() => {
      const zu = this.eier.filter((e) => e.stand === "zu"), eins = this.auf.length === 1 && this.auf[0];
      const e = (eins && zu.find((x) => x.art === eins.art && x.gesehen)) || zu[(Math.random() * zu.length) | 0];
      if (e) this.wackel(e);
      this.winke();
    }, 7000);
  }
}
