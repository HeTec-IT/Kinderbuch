/* Elternbereich: Bücher verwalten, ChatGPT-Bücher einfügen, Stimme aufnehmen, Tipp-Punkte setzen, sichern. */
import { el, tx, SYMBOL, FLAGGE, groesse, klemme } from "./hilfe.js";
import { alleBuecher, holeBuch, aendereBuch, loescheBuch, speichereBuch, bildAdresse, gibFrei, punkteVon, spielVon, stimmenVon, speichereStimme, loescheStimme, holeStimme, speicherInfo, wert, setzeWert, gleicheAb, ladeBilder } from "./daten.js";
import { KLAENGE, KLANG_LISTE, spiele, tonSitzung } from "./klang.js";
import { FIGUREN, baueAuftrag } from "./auftrag.js";
import { Klartext, liesText, pruefeBuch, legeAn, sichte, ausPdf, sichere, stelleHer, gibDatei } from "./import.js";

const knopf = (text, fn, art = "", sym) => el("button", { class: "ek " + art, type: "button", onclick: fn }, [sym ? el("span", { class: "esym", svg: SYMBOL[sym] }) : null, text]);
const feld = (name, n, hilfe) => el("label", { class: "feld" }, [el("b", { text: name }), n, hilfe ? el("small", { text: hilfe }) : null]);

export class Eltern {
  constructor(wurzel, { einstellung, fertig }) {
    this.w = wurzel;
    this.e = einstellung;
    this.fertig = fertig;
    this.urls = [];
  }
  leere(...kinder) {
    this.urls.forEach(gibFrei);
    this.urls = [];
    if (this.band) { this.band.getTracks().forEach((t) => t.stop()); this.band = null; tonSitzung("playback"); }
    if (this.ton) { this.ton.pause(); this.ton = null; }
    this.w.replaceChildren(...kinder);
    this.w.scrollTop = 0;
    this.w.hidden = false;
  }
  kopf(titel, zurueck) {
    return el("header", { class: "ekopf" }, [el("button", { class: "knopf klein weiss", type: "button", "aria-label": zurueck ? "Zurück" : "Schließen", svg: zurueck ? SYMBOL.zurueck : SYMBOL.zu, onclick: zurueck || (() => this.zu()) }), el("h1", { text: titel })]);
  }
  zu() { this.leere(); this.w.hidden = true; this.fertig(); }
  melde(text, art = "") {
    const alt = this.w.querySelector(".meldung");
    if (alt) alt.remove();
    if (text) { const m = el("p", { class: "meldung " + art, role: "status", text }); this.w.querySelector(".ekopf").after(m); m.scrollIntoView({ block: "nearest" }); }
  }
  async versuche(fn) {
    try { await fn(); } catch (e) { if (!(e instanceof Klartext)) console.error(e); this.melde(e instanceof Klartext ? e.message : "Das hat nicht geklappt. Bitte noch einmal versuchen.", "fehler"); }
  }

  /* ---------- Tor: kleine Rechenaufgabe ---------- */
  tor() {
    const a = 3 + ((Math.random() * 6) | 0), b = 5 + ((Math.random() * 5) | 0), r = a + b;
    const zahlen = [r, r - 2, r + 3].sort(() => Math.random() - 0.5);
    this.leere(el("div", { class: "etor" }, [
      el("h1", { text: "Nur für Große" }),
      el("p", { text: `Wie viel ist ${a} + ${b}?` }),
      el("div", { class: "reihe mitte" }, zahlen.map((z) => knopf(String(z), () => (z === r ? this.start() : this.zu()), "zahlk"))),
      knopf("Zurück zu den Büchern", () => this.zu(), "text")
    ]));
  }

  /* ---------- Übersicht ---------- */
  async start() {
    const liste = el("div", { class: "eliste" });
    const buecher = await alleBuecher();
    this.leere(this.kopf("Elternbereich"), el("div", { class: "einhalt" }, [
      el("div", { class: "reihe" }, [knopf("Neues Buch", () => this.neuesBuch(), "haupt", "plus"), knopf("Sichern und Einstellungen", () => this.einstellungen())]),
      liste
    ]));
    for (const b of buecher) {
      const u = await bildAdresse(b, b.buch.cover.bild);
      this.urls.push(u);
      const st = (await stimmenVon(b.id)).length;
      const info = [`${b.buch.szenen.length} Szenen`, st ? `${st} Aufnahmen` : "", b.fertig ? "schon gelesen" : ""].filter(Boolean).join(", ");
      liste.append(el("button", { class: "ebuch" + (b.aktiv === false ? " aus" : ""), type: "button", onclick: () => this.buch(b.id) }, [el("img", { src: u, alt: "" }), el("span", {}, [el("b", { text: tx(b.buch.titel, "de") }), el("small", { text: b.aktiv === false ? "ausgeblendet" : info })])]));
    }
  }

  /* ---------- Ein Buch ---------- */
  async buch(id) {
    const b = await holeBuch(id);
    if (!b) return this.start();
    const u = await bildAdresse(b, b.buch.cover.bild);
    const titel = el("input", { type: "text", id: "buchtitel", value: tx(b.buch.titel, "de"), maxlength: "80" });
    titel.addEventListener("change", async () => { if (!titel.value.trim()) return; b.buch.titel = { ...(typeof b.buch.titel === "object" ? b.buch.titel : {}), de: titel.value.trim() }; await aendereBuch(id, { buch: b.buch }); this.melde("Titel gespeichert."); });
    const sicher = (text, ja, fn) => { const p = el("div", { class: "sicher" }, [el("p", { text }), el("div", { class: "reihe" }, [knopf(ja, fn, "rot"), knopf("Abbrechen", () => p.remove())])]); this.w.querySelector(".einhalt").append(p); p.scrollIntoView({ behavior: "smooth", block: "end" }); };
    const schieb = async (d) => {
      const l = await alleBuecher(), i = l.findIndex((x) => x.id === id), j = i + d;
      if (j < 0 || j >= l.length) return this.melde(d < 0 ? "Das Buch steht schon ganz vorn." : "Das Buch steht schon ganz hinten.");
      [l[i], l[j]] = [l[j], l[i]];
      for (let k = 0; k < l.length; k++) if (l[k].reihe !== k + 1) await aendereBuch(l[k].id, { reihe: k + 1 });
      this.melde(`Das Buch steht jetzt auf Platz ${j + 1}.`);
    };
    this.leere(this.kopf(tx(b.buch.titel, "de"), () => this.start()), el("div", { class: "einhalt" }, [
      el("div", { class: "bkopf" }, [el("img", { src: u, alt: "" }), el("div", {}, [feld("Titel", titel), el("label", { class: "schalter" }, [el("input", { type: "checkbox", checked: b.aktiv !== false, onchange: (e) => aendereBuch(id, { aktiv: e.target.checked }) }), "In der Welt zeigen"])])]),
      el("div", { class: "reihe" }, [knopf("Stimme, Texte und Tipp-Punkte", () => this.szene(id, 1), "haupt", "mikro")]),
      el("div", { class: "reihe" }, [knopf("Weiter nach vorn", () => schieb(-1), "", "zurueck"), knopf("Weiter nach hinten", () => schieb(1), "", "weiter")]),
      el("div", { class: "reihe" }, [
        knopf("Ei wieder schließen", async () => { await aendereBuch(id, { fertig: false, weit: 0 }); this.melde("Das Ei ist wieder zu. Beim nächsten Lesen schlüpft das Tier noch einmal."); }),
        knopf(b.quelle === "eigen" ? "Buch löschen" : "Aus der App entfernen", () => sicher(b.quelle === "eigen" ? "Das Buch mit allen Bildern und Aufnahmen wird gelöscht. Das lässt sich nur mit einer Sicherung zurückholen." : "Das Buch verschwindet mit allen Aufnahmen. Unter „Sichern und Einstellungen“ kannst du es zurückholen, die Aufnahmen nicht.", "Ja, entfernen", async () => { if (b.quelle === "repo") { const g = await wert("geloescht", []); if (!g.includes(id)) await setzeWert("geloescht", [...g, id]); } await loescheBuch(id); this.start(); }), "rotrand")
      ])
    ]));
    this.urls.push(u);
  }

  /* ---------- Szene: Stimme, Text, Tipp-Punkte ---------- */
  async szene(id, nr, sprache) {
    const b = await holeBuch(id);
    const n = b.buch.szenen.length;
    const d = nr ? b.buch.szenen[nr - 1] : b.buch.cover;
    const sprachen = ["de", "pt"].filter((s) => s === "de" || (typeof b.buch.titel === "object" && b.buch.titel.pt));
    const s = sprache && sprachen.includes(sprache) ? sprache : sprachen.includes(this.e.sprache) ? this.e.sprache : "de";
    const u = await bildAdresse(b, d.bild);
    const eigen = b.quelle === "eigen";

    /* Aufnahme */
    const aufnahme = el("div", { class: "aufnahme" });
    const zeigeAufnahme = async () => {
      const da = await holeStimme(id, nr, s);
      const geht = navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder;
      aufnahme.replaceChildren(
        geht ? knopf(da ? "Neu aufnehmen" : "Aufnehmen", () => this.nimmAuf(id, nr, s, aufnahme, zeigeAufnahme), "rot", "mikro") : el("p", { text: "Das Mikrofon ist hier nicht verfügbar. In der App auf dem iPad geht es." }),
        ...(da ? [knopf("Anhören", () => { if (this.ton) this.ton.pause(); const a = URL.createObjectURL(da); this.urls.push(a); this.ton = new Audio(a); this.ton.play().catch(() => {}); }, "", "play"), knopf("Löschen", async () => { await loescheStimme(id, nr, s); zeigeAufnahme(); }, "text")] : []));
    };
    await zeigeAufnahme();

    /* Texte: bei eigenen Büchern änderbar */
    const textFeld = (sp) => {
      const t = el("textarea", { id: "text-" + sp, rows: 4, lang: sp }, [tx(d.text, sp) && typeof d.text === "object" ? d.text[sp] || "" : d.text || ""]);
      t.addEventListener("change", async () => { const q = await holeBuch(id); const z = q.buch.szenen[nr - 1]; z.text = { ...(typeof z.text === "object" ? z.text : { de: z.text }), [sp]: t.value.trim() }; await speichereBuch(q); this.melde("Text gespeichert."); });
      return feld(sp === "de" ? "Text auf Deutsch" : "Text auf Portugiesisch", t);
    };

    /* Tipp-Punkte */
    const punkte = structuredClone(punkteVon(b, nr)), sp = spielVon(b, nr) ? structuredClone(spielVon(b, nr)) : null;
    const merke = async () => { const q = await holeBuch(id); await aendereBuch(id, { punkte: { ...(q.punkte || {}), [nr]: punkte }, ...(sp ? { spiele: { ...(q.spiele || {}), [nr]: sp } } : {}) }); };
    const flaeche = el("div", { class: "pflaeche" }, [el("img", { src: u, alt: "", draggable: false })]);
    const detail = el("div", { class: "pdetail" });
    let gewaehlt = null;
    const male = () => {
      flaeche.querySelectorAll(".pp").forEach((x) => x.remove());
      const setz = (o, lese, schreibe, klasse, text) => {
        const [x, y, r] = lese();
        const k = el("button", { class: "pp " + klasse, type: "button", "aria-label": text, style: { left: x + "%", top: y + "%", width: r * 2 + "%" } }, [el("span", { text })]);
        let z = null;
        k.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); try { k.setPointerCapture(e.pointerId); } catch (_) { /* egal */ } z = { weg: false }; gewaehlt = o; zeigeDetail(); flaeche.querySelectorAll(".pp").forEach((q) => q.classList.remove("an")); k.classList.add("an"); });
        k.addEventListener("pointermove", (e) => { if (!z) return; const q = flaeche.getBoundingClientRect(); const nx = klemme(((e.clientX - q.left) / q.width) * 100, 0, 100), ny = klemme(((e.clientY - q.top) / q.height) * 100, 0, 100); if (!z.weg && Math.hypot(nx - x, ny - y) < 1.5) return; z.weg = true; schreibe(+nx.toFixed(1), +ny.toFixed(1)); k.style.left = nx + "%"; k.style.top = ny + "%"; });
        for (const t of ["pointerup", "pointercancel"]) k.addEventListener(t, () => { if (z && z.weg) merke(); z = null; });
        if (gewaehlt === o) k.classList.add("an");
        flaeche.append(k);
      };
      punkte.forEach((p) => setz(p, () => [p.x, p.y, p.r || 10], (x, y) => { p.x = x; p.y = y; }, "", tx(p.wort, s) || (KLAENGE[p.ton] || {}).name || "Punkt"));
      if (sp) (sp.ziele ? sp.ziele.map((z, i) => [z, "Spiel " + (i + 1)]) : sp.x !== undefined ? [[sp, "Spiel"]] : []).forEach(([z, t]) => setz(z, () => (Array.isArray(z) ? [z[0], z[1], sp.r || 10] : [z.x, z.y, z.r || 13]), (x, y) => { if (Array.isArray(z)) { z[0] = x; z[1] = y; } else { z.x = x; z.y = y; } }, "ziel", t));
    };
    const zeigeDetail = () => {
      if (!gewaehlt || !punkte.includes(gewaehlt)) {
        detail.replaceChildren(el("p", { text: gewaehlt ? "Das ist ein Ziel vom Mitmach-Spiel. Du kannst es verschieben." : "Tippe ins Bild, um einen neuen Punkt zu setzen. Punkte kannst du mit dem Finger verschieben." }));
        return;
      }
      const p = gewaehlt;
      const wahl = el("select", { id: "klang" }, KLANG_LISTE.map((k) => el("option", { value: k, selected: k === p.ton, text: KLAENGE[k].name })));
      wahl.addEventListener("change", () => { p.ton = wahl.value; spiele(p.ton); merke(); });
      const wort = (l) => { const i = el("input", { type: "text", id: "wort-" + l, value: (typeof p.wort === "object" ? p.wort[l] : p.wort) || "", maxlength: "40", placeholder: l === "de" ? "zum Beispiel: der Hund" : "por exemplo: o cachorro" }); i.addEventListener("change", () => { p.wort = { ...(typeof p.wort === "object" ? p.wort : {}), [l]: i.value.trim() }; merke(); male(); }); return feld(l === "de" ? "Wort" : "Wort auf Portugiesisch", i); };
      const gr = el("input", { type: "range", id: "punktgroesse", min: 5, max: 25, value: p.r || 10 });
      gr.addEventListener("input", () => { p.r = +gr.value; male(); });
      gr.addEventListener("change", merke);
      detail.replaceChildren(el("div", { class: "zwei" }, [el("div", { class: "klangwahl" }, [feld("Geräusch", wahl), el("button", { class: "knopf klein gelb", type: "button", "aria-label": "Geräusch anhören", svg: SYMBOL.ton, onclick: () => spiele(p.ton) })]), feld("Größe", gr), ...sprachen.map(wort)]), knopf("Punkt löschen", () => { punkte.splice(punkte.indexOf(p), 1); gewaehlt = null; merke(); male(); zeigeDetail(); }, "text"));
    };
    flaeche.addEventListener("click", (e) => {
      if (e.target.closest(".pp")) return;
      const q = flaeche.getBoundingClientRect();
      if (punkte.length >= 12) return this.melde("Zwölf Punkte in einem Bild sind genug.");
      gewaehlt = { x: +(((e.clientX - q.left) / q.width) * 100).toFixed(1), y: +(((e.clientY - q.top) / q.height) * 100).toFixed(1), r: 10, ton: "zauber", wort: {} };
      punkte.push(gewaehlt);
      merke(); male(); zeigeDetail();
    });

    this.leere(this.kopf(nr ? `Szene ${nr} von ${n}` : "Titelbild", () => this.buch(id)), el("div", { class: "einhalt breit2" }, [
      el("div", { class: "blaettern" }, [
        knopf("Vorige", () => this.szene(id, nr - 1, s), "", "zurueck"),
        sprachen.length > 1 ? el("div", { class: "sprachen" }, sprachen.map((l) => el("button", { class: "flagge" + (l === s ? " an" : ""), type: "button", "aria-label": l === "de" ? "Deutsch" : "Portugiesisch", "aria-pressed": String(l === s), svg: FLAGGE[l], onclick: () => this.szene(id, nr, l) }))) : null,
        knopf("Nächste", () => this.szene(id, nr + 1, s), "", "weiter")
      ]),
      el("div", { class: "szeneraster" }, [
        el("section", {}, [el("h2", { text: "Tipp-Punkte" }), flaeche, detail]),
        el("section", {}, [
          ...(nr ? [el("h2", { text: "Vorlesen mit deiner Stimme" }), el("div", { class: "lesetext", lang: s }, [tx(d.titel, s) ? el("b", { text: tx(d.titel, s) }) : null, ...tx(d.text, s).split("\n").map((t) => el("p", { text: t })), tx(d.mitmachen, s) ? el("p", { text: tx(d.mitmachen, s) }) : null]), aufnahme] : [el("p", { text: "Auf dem Titelbild gibt es nur Tipp-Punkte." })]),
          ...(eigen && nr ? [el("h2", { text: "Text ändern" }), ...sprachen.map(textFeld)] : [])
        ])
      ])
    ]));
    this.urls.push(u);
    const bl = this.w.querySelectorAll(".blaettern > .ek");
    bl[0].disabled = nr <= 0;
    bl[1].disabled = nr >= n;
    male();
    zeigeDetail();
  }

  async nimmAuf(id, nr, s, kasten, danach) {
    let st;
    tonSitzung("play-and-record");
    try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true } }); } catch (_) { tonSitzung("playback"); return this.melde("Das Mikrofon ist gesperrt. Bitte in den Einstellungen des Geräts für diese App erlauben.", "fehler"); }
    this.band = st;
    const typ = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(st, typ ? { mimeType: typ } : undefined);
    const teile = [];
    const uhr = el("b", { text: "0:00" });
    const an = Date.now();
    const takt = setInterval(() => { const q = Math.floor((Date.now() - an) / 1000); uhr.textContent = `${Math.floor(q / 60)}:${String(q % 60).padStart(2, "0")}`; if (q >= 180) r.stop(); }, 250);
    r.ondataavailable = (e) => { if (e.data.size) teile.push(e.data); };
    r.onstop = async () => {
      clearInterval(takt);
      st.getTracks().forEach((t) => t.stop());
      this.band = null;
      tonSitzung("playback");
      if (teile.length) await speichereStimme(id, nr, s, new Blob(teile, { type: (r.mimeType || "audio/mp4").split(";")[0] }));
      if (kasten.isConnected) danach();
    };
    r.start();
    kasten.replaceChildren(el("span", { class: "laeuft" }), uhr, knopf("Fertig", () => r.stop(), "haupt", "ok"));
  }

  /* ---------- Neues Buch ---------- */
  neuesBuch() {
    const thema = el("textarea", { id: "thema", rows: 3, placeholder: "zum Beispiel: Lio geht zum ersten Mal zum Zahnarzt und hat ein bisschen Angst" });
    const figuren = Object.keys(FIGUREN).map((n, i) => el("label", { class: "chip" }, [el("input", { type: "checkbox", value: n, checked: i < 2 }), n]));
    const anzahl = el("select", { id: "szenenzahl" }, [6, 8, 10, 12].map((z) => el("option", { value: z, selected: z === 8, text: z + " Szenen" })));
    const pt = el("input", { type: "checkbox", checked: true, id: "mitpt" });
    const ausgabe = el("textarea", { class: "auftrag", rows: 6, readonly: true, hidden: true, "aria-label": "Auftrag für ChatGPT" });
    const kopiere = async () => {
      const t = baueAuftrag({ thema: thema.value, figuren: figuren.map((f) => f.firstChild).filter((i) => i.checked).map((i) => i.value), szenen: +anzahl.value, pt: pt.checked });
      ausgabe.value = t;
      ausgabe.hidden = false;
      try { await navigator.clipboard.writeText(t); this.melde("Kopiert. Jetzt ChatGPT öffnen, einfügen und losschicken.", "gut"); } catch (_) { ausgabe.focus(); ausgabe.select(); this.melde("Bitte den markierten Text kopieren und in ChatGPT einfügen."); }
    };
    let gesammelt = { bilder: [], text: "", pdf: null };
    const vorschau = el("div", { class: "vorschau" });
    const text = el("textarea", { id: "chattext", rows: 4, placeholder: "Nur nötig, wenn du keine ZIP-Datei hast: den Codeblock von ChatGPT hier einfügen" });
    const datei = el("input", { type: "file", multiple: true, hidden: true, accept: ".zip,.json,.txt,.pdf,image/*,application/zip,application/pdf" });
    const anlegen = knopf("Buch anlegen", () => this.versuche(los), "haupt", "ok");
    anlegen.hidden = true;
    const zeichne = () => {
      vorschau.replaceChildren(...gesammelt.bilder.map((b, i) => {
        const u = URL.createObjectURL(b.blob);
        this.urls.push(u);
        const tausch = (j) => { const l = gesammelt.bilder; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; zeichne(); };
        return el("figure", {}, [el("img", { src: u, alt: "" }), el("figcaption", { text: i === 0 ? "Titelbild" : "Szene " + i }), el("button", { type: "button", "aria-label": "Nach vorn", svg: SYMBOL.zurueck, onclick: () => tausch(i - 1) }), el("button", { type: "button", "aria-label": "Nach hinten", svg: SYMBOL.weiter, onclick: () => tausch(i + 1) })]);
      }));
      if (gesammelt.pdf) vorschau.append(el("p", { text: "PDF: " + gesammelt.pdf.name }));
      anlegen.hidden = !gesammelt.bilder.length && !gesammelt.pdf;
    };
    datei.addEventListener("change", () => this.versuche(async () => {
      if (!datei.files.length) return;
      this.melde("Dateien werden gelesen …");
      const g = await sichte([...datei.files]);
      datei.value = "";
      if (g.sicherung) { const n = await stelleHer(g.sicherung, (t) => this.melde(t)); return this.melde(`Das war eine Sicherung. ${n} Bücher sind wieder da.`, "gut"); }
      gesammelt.bilder = [...gesammelt.bilder, ...g.bilder];
      if (g.text) { gesammelt.text = g.text; text.value = g.text; }
      if (g.pdf) gesammelt.pdf = g.pdf;
      zeichne();
      if (!g.bilder.length && !g.pdf && !g.text) throw new Klartext("Darin sind keine Bilder. Gebraucht wird die ZIP-Datei von ChatGPT oder die einzelnen Bilder.");
      if (gesammelt.text && gesammelt.bilder.length) { await los(); } else if (gesammelt.pdf) this.melde("PDF gefunden. Tippe auf „Buch anlegen“."); else if (!gesammelt.text) this.melde("Bilder sind da. Jetzt noch den Text von ChatGPT einfügen, oder ohne Text anlegen."); else this.melde("Der Text ist da. Jetzt noch die Bilder wählen.");
    }));
    const los = async () => {
      const stand = (t) => this.melde(t);
      if (gesammelt.pdf && !gesammelt.bilder.length) { const e = await ausPdf(gesammelt.pdf, "", stand); return this.angelegt(e, ["Aus der PDF wurde ein Buch ohne Tipp-Punkte. Die kannst du jetzt setzen."]); }
      let r;
      if (text.value.trim()) r = pruefeBuch(liesText(text.value), gesammelt.bilder.length);
      else { const l = gesammelt.bilder.length; r = { buch: pruefeBuch({ titel: "Neues Buch", szenen: Array.from({ length: Math.max(1, l - 1) }, () => ({ punkte: [] })) }).buch, hinweise: ["Das Buch hat noch keinen Text. Titel, Texte und Tipp-Punkte kannst du jetzt ergänzen."] }; }
      const e = await legeAn(r.buch, gesammelt.bilder, stand);
      this.angelegt(e, r.hinweise);
    };
    this.leere(this.kopf("Neues Buch", () => this.start()), el("div", { class: "einhalt" }, [
      el("section", { class: "karte" }, [
        el("h2", { text: "Buch bei ChatGPT bestellen" }),
        feld("Worum soll es gehen?", thema),
        el("div", { class: "reihe" }, figuren),
        el("div", { class: "reihe" }, [anzahl, el("label", { class: "chip" }, [pt, "auch auf Portugiesisch"])]),
        knopf("Auftrag für ChatGPT kopieren", kopiere, "haupt"),
        ausgabe
      ]),
      el("section", { class: "karte" }, [
        el("h2", { text: "Fertiges Buch einfügen" }),
        el("p", { text: "Die ZIP-Datei von ChatGPT auswählen, fertig. Einzelne Bilder oder eine PDF gehen auch." }),
        knopf("Datei auswählen", () => datei.click(), "haupt", "plus"), datei,
        vorschau,
        feld("Text von ChatGPT", text),
        anlegen
      ])
    ]));
  }
  async angelegt(e, hinweise) {
    await this.buch(e.id);
    this.melde("Das Buch ist da! " + hinweise.slice(0, 4).join(" "), "gut");
  }

  /* ---------- Sichern & Einstellungen ---------- */
  async einstellungen() {
    const datei = el("input", { type: "file", hidden: true, accept: ".zip,application/zip" });
    datei.addEventListener("change", () => this.versuche(async () => {
      if (!datei.files[0]) return;
      const g = await sichte([datei.files[0]]);
      datei.value = "";
      if (!g.sicherung) throw new Klartext("Das ist keine Sicherung. Neue Bücher kommen über „Neues Buch“ in die App.");
      const n = await stelleHer(g.sicherung, (t) => this.melde(t));
      this.melde(`${n} Bücher sind wieder da.`, "gut");
    }));
    const laut = el("input", { type: "range", id: "laut", min: 0, max: 1, step: 0.05, value: this.e.laut });
    laut.addEventListener("change", () => { this.e.setze("laut", +laut.value); spiele("glocke"); });
    const weg = await wert("geloescht", []);
    this.leere(this.kopf("Sichern und Einstellungen", () => this.start()), el("div", { class: "einhalt" }, [
      el("section", { class: "karte" }, [
        el("h2", { text: "Einstellungen" }),
        feld("Lautstärke der App", laut),
        el("label", { class: "schalter" }, [el("input", { type: "checkbox", checked: this.e.worte, onchange: (e) => this.e.setze("worte", e.target.checked) }), "Wörter und Lob laut sprechen"]),
        feld("Sprache beim Öffnen", el("select", { id: "sprache", onchange: (e) => this.e.setze("sprache", e.target.value) }, [el("option", { value: "de", text: "Deutsch", selected: this.e.sprache === "de" }), el("option", { value: "pt", text: "Português", selected: this.e.sprache === "pt" })]))
      ]),
      el("section", { class: "karte" }, [
        el("h2", { text: "Sichern" }),
        el("p", { text: "Alles liegt nur auf diesem Gerät. Eine Sicherung enthält deine eigenen Bücher, alle Aufnahmen und die geschlüpften Tiere." }),
        el("div", { class: "reihe" }, [
          knopf("Alles sichern", () => this.versuche(async () => { const { blob, name } = await sichere((t) => this.melde(t)); this.melde(`Die Sicherung ist fertig (${groesse(blob.size)}).`, "gut"); this.w.querySelector(".meldung").append(" ", knopf("Speichern", () => gibDatei(blob, name), "haupt")); }), "haupt"),
          knopf("Sicherung zurückholen", () => datei.click()), datei
        ])
      ]),
      el("section", { class: "karte" }, [
        el("h2", { text: "Speicher" }),
        el("p", { text: `Die Bücher belegen ${groesse(await speicherInfo())} auf diesem Gerät.` }),
        weg.length ? knopf(`Entfernte Bücher zurückholen (${weg.length})`, () => this.versuche(async () => { await setzeWert("geloescht", []); this.melde("Bücher werden geladen …"); await gleicheAb(); ladeBilder(); this.melde("Die Bücher sind wieder da.", "gut"); })) : null
      ])
    ]));
  }
}
