/* Die Papierwelt: eine Landschaft zum Schieben. Jedes Buch ist ein Ort, neben jedem liegt ein Ei. */
import { el, tx, klemme, wahl, SYMBOL, halteKnopf, schlaf } from "./hilfe.js";
import { bildAdresse, gibFrei } from "./daten.js";
import { spiele } from "./klang.js";
import { tierKlang, tierWort } from "./tiere.js";

/* Fenster im Ort (Mitte x/y, Radius) als Anteil von Breite/Höhe der Zeichnung 600×780 */
export const ORTE = {
  ballon: { x: 0.5, y: 0.336, r: 0.287, hoch: 4 }, haus: { x: 0.5, y: 0.5026, r: 0.28, hoch: 0 }, pilz: { x: 0.5, y: 0.6026, r: 0.267, hoch: 0 },
  rakete: { x: 0.5, y: 0.4333, r: 0.2634, hoch: 2 }, baum: { x: 0.5, y: 0.3718, r: 0.2734, hoch: 0 },
  memory: { x: 0.5, y: 0.5641, r: 0.2767, hoch: 0 }       // kein Buch, sondern das Eier-Spiel
};
const FOLGE = ["pilz", "haus", "baum", "ballon", "rakete"];
const TIEFE = [0, 2.5, -1.5, 1.5, -0.5];       // damit nicht alles auf einer Linie steht

export class Welt {
  constructor(wurzel, { oeffne, memory, eltern, einstellung }) {
    this.w = wurzel;
    this.oeffne = oeffne;
    this.memory = memory;
    this.einstellung = einstellung;
    this.urls = [];
    this.himmel = el("div", { class: "himmel" }, [
      el("div", { class: "sternenzelt", style: { background: Array.from({ length: 70 }, (_, i) => `radial-gradient(circle at ${(Math.random() * 100).toFixed(1)}% ${(Math.random() * 100).toFixed(1)}%, ${i % 3 ? "#fff" : "#FFE9A3"} ${i % 7 ? 1.3 : 2.4}px, transparent ${i % 7 ? 2 : 3.2}px)`).join(",") } }),
      (this.sonne = el("button", { class: "gestirn", type: "button", "aria-label": "Tag und Nacht" }, [el("span", { class: "sonne" }, [el("img", { src: "img/sonne.webp", alt: "", draggable: false })]), el("span", { class: "mond" }, [el("img", { src: "img/mond.webp", alt: "", draggable: false })])])),
      ...[[1, 30, 9, 70], [2, 62, 20, 95], [1, 88, 5, 120]].map(([n, l, t, d]) => el("button", { class: "wolke", type: "button", "aria-label": "Wolke", style: { left: l + "%", top: `calc(${t} * var(--u))`, "--d": d + "s" }, onclick: (e) => this.regne(e.currentTarget) }, [el("img", { src: `img/wolke-${n}.webp`, alt: "" })]))
    ]);
    this.lagen = [["berge", 0.12], ["huegel", 0.32], ["wiese", 1]].map(([n, f]) => { const d = el("div", { class: "lage " + n }); d.f = f; return d; });
    this.gras = el("div", { class: "lage gras" });
    this.gras.f = 1.22;
    this.streifen = el("div", { class: "streifen" });
    this.rolle = el("div", { class: "rolle" }, [this.streifen]);
    this.tor = el("button", { class: "knopf klein tor", type: "button", "aria-label": "Elternbereich (gedrückt halten)", "data-hinweis": "Für Eltern: gedrückt halten", svg: SYMBOL.schloss });
    halteKnopf(this.tor, 1200, eltern);
    this.w.append(this.himmel, ...this.lagen, el("div", { class: "dunkelheit" }), this.rolle, this.gras, this.tor);
    this.rolle.addEventListener("scroll", () => this.schiebe(), { passive: true });
    this.sonne.addEventListener("click", () => { this.nacht(!document.body.classList.contains("nacht")); spiele(document.body.classList.contains("nacht") ? "spieluhr" : "melodie"); });
    this.streifen.addEventListener("click", (e) => { if (e.target === this.streifen) this.blume(e); });
    // Mausrad am PC: seitwärts rollen
    this.rolle.addEventListener("wheel", (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) this.rolle.scrollLeft += e.deltaY; }, { passive: true });
    window.addEventListener("resize", () => this.schiebe());
    const h = new Date().getHours();
    this.nacht(h >= 19 || h < 6);
  }

  nacht(an) {
    document.body.classList.toggle("nacht", an);
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = an ? "#1B2352" : "#6EC3E8";
  }

  schiebe() {
    if (this.rf) return;
    this.rf = requestAnimationFrame(() => {
      this.rf = 0;
      const x = this.rolle.scrollLeft;
      for (const l of [...this.lagen, this.gras]) {
        const k = l.kachel || (l.kachel = parseFloat(getComputedStyle(l).backgroundSize)) || 1;
        l.style.transform = `translate3d(${-((x * l.f) % k)}px,0,0)`;
      }
    });
  }

  async zeige(buecher) {
    const alt = this.urls;
    this.urls = [];
    const s = this.einstellung.sprache;
    const teile = [];
    let i = 0;
    for (const b of buecher) {
      const c = b.buch.cover || {};
      const u = await bildAdresse(b, c.bild);
      this.urls.push(u);
      const art = FOLGE.includes(b.buch.ort) ? b.buch.ort : FOLGE[i % FOLGE.length];
      teile.push(this.platz(art, tx(b.buch.titel, s), u, c.fokus || [50, 45], TIEFE[i % TIEFE.length], () => this.oeffne(b), b.fertig ? this.tier(b) : this.ei(b)));
      i++;
    }
    // Das Memory-Haus steht immer ganz vorn
    if (teile.length) teile.unshift(this.platz("memory", s === "pt" ? "Casa da Memória" : "Memory-Haus", "img/memory-fenster.webp", [50, 50], 0, () => this.memory()));
    this.streifen.replaceChildren(...teile);
    if (!buecher.length) this.streifen.append(el("p", { class: "leer", text: "Hier wachsen bald Bücher." }));
    alt.forEach(gibFrei);
    for (const l of [...this.lagen, this.gras]) l.kachel = 0;
    this.schiebe();
  }

  /** Ein Ort in der Landschaft: Haus mit rundem Fenster, Schild und etwas daneben */
  platz(art, name, url, fokus, tiefe, oeffne, daneben = null) {
    const o = ORTE[art], stelle = `${fokus[0]}% ${fokus[1]}%`;
    const fenster = el("span", { class: "fenster", style: { left: (o.x - o.r) * 100 + "%", top: `calc(${o.y * 100}% - ${o.r} * var(--b))`, width: o.r * 200 + "%" } }, [
      el("img", { src: url, alt: "", draggable: false, style: { objectPosition: stelle } })
    ]);
    const knopf = el("button", { class: "ort " + art, type: "button", "aria-label": name }, [fenster, el("img", { class: "zeichnung", src: `img/ort-${art}.webp`, alt: "", draggable: false })]);
    knopf.addEventListener("click", () => this.tauche(knopf, url, stelle, oeffne));
    return el("div", { class: "platz", style: { "--hoch": o.hoch + tiefe } }, [knopf, el("div", { class: "schild", text: name }), daneben]);
  }

  ei(b) {
    const n = b.buch.szenen.length, riss = b.weit ? klemme(Math.floor((b.weit / n) * 3), 0, 2) : 0;
    const e = el("button", { class: "ei", type: "button", "aria-label": "Ei" }, [el("img", { src: `img/ei-${riss}.webp`, alt: "", draggable: false })]);
    e.addEventListener("click", () => {
      spiele("klopfen");
      this.neu(e, "wackelt");
      e.parentNode.querySelectorAll(".wort").forEach((n) => n.remove());
      const t = el("div", { class: "wort", role: "status", style: { left: e.offsetLeft + e.offsetWidth / 2 + "px", top: e.offsetTop - 4 + "px" } }, [el("b", { text: this.einstellung.sprache === "pt" ? "Tem alguém aí!" : "Da ist jemand drin!" }), el("i", { text: this.einstellung.sprache === "pt" ? "Leiam o livro até o fim." : "Lest das Buch bis zum Ende." })]);
      e.parentNode.append(t);
      setTimeout(() => t.classList.add("weg"), 2600);
      setTimeout(() => t.remove(), 2950);
    });
    return e;
  }
  tier(b) {
    const t = b.tier || "dino";
    const e = el("button", { class: "tierchen", type: "button", "aria-label": tierWort(t, this.einstellung.sprache), style: { "--w": Math.random() * 4 + "s" } }, [el("img", { src: `img/tier-${t}.webp`, alt: "", draggable: false })]);
    e.addEventListener("click", () => { spiele(tierKlang(t)); this.neu(e, "huepft"); });
    return e;
  }
  neu(n, k) { n.classList.remove(k); void n.offsetWidth; n.classList.add(k); }

  regne(w) {
    spiele("regen");
    this.neu(w, "regnet");
    for (let i = 0; i < 9; i++) {
      const t = el("i", { class: "regentropfen", style: { left: 12 + Math.random() * 76 + "%", animationDelay: Math.random() * 0.9 + "s" } });
      t.addEventListener("animationend", () => t.remove());
      w.append(t);
    }
  }
  blume(e) {
    const r = this.streifen.getBoundingClientRect();
    const y = e.clientY - r.top;
    if (y < r.height * 0.66) { spiele("_tippen"); return; }
    spiele("xylophon");
    const f = wahl(["#E9493B", "#F58FA8", "#FFFDF7", "#FFC72C", "#B58BE0"]);
    const b = el("div", { class: "bluemchen", style: { left: e.clientX - r.left + "px", top: y + "px", "--f": f }, svg: '<svg viewBox="-20 -34 40 38"><path d="M0 2V-14" stroke="#23744B" stroke-width="4" stroke-linecap="round"/><g fill="var(--f)"><circle cx="0" cy="-29" r="6"/><circle cx="8" cy="-23" r="6"/><circle cx="5" cy="-14" r="6"/><circle cx="-5" cy="-14" r="6"/><circle cx="-8" cy="-23" r="6"/></g><circle cx="0" cy="-20.5" r="5" fill="#FFB52C"/></svg>' });
    this.streifen.append(b);
    const alle = this.streifen.querySelectorAll(".bluemchen");
    if (alle.length > 24) alle[0].remove();
  }

  /** In das Fenster eintauchen */
  async tauche(knopf, url, stelle, oeffne) {
    if (this.taucht) return;
    this.taucht = true;
    spiele("huiii");
    const r = knopf.querySelector(".fenster").getBoundingClientRect(), q = this.w.getBoundingClientRect();
    const iris = el("div", { class: "iris", style: { "--x": r.left - q.left + r.width / 2 + "px", "--y": r.top - q.top + r.height / 2 + "px", "--r": r.width / 2 + "px", "--weit": Math.hypot(q.width, q.height) + "px" } }, [el("img", { src: url, alt: "", style: { objectPosition: stelle } })]);
    this.w.append(iris);
    const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
    await Promise.all([schlaf(ruhig ? 50 : 560), oeffne()]);
    iris.remove();
    this.taucht = false;
  }
}
