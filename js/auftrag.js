/* Der Auftrag für ChatGPT: wird im Elternbereich zusammengestellt und kopiert. */
import { KLANG_LISTE } from "./klang.js";
import { STIMMUNGEN } from "./teilchen.js";
import { DECKEN_LISTE } from "./spiele.js";

export const FIGUREN = {
  Lio: "Lio: kleiner Junge (ca. 3–4 Jahre), lockige goldblonde Haare, große braune Augen, gelb-türkis gestreiftes T-Shirt, blaue Jeans, weiße Socken mit blauer Spitze",
  Luan: "Luan: kleiner Junge (3 Jahre), strubbelige dunkelbraune Haare, große braune Augen, weißes T-Shirt mit grünem Dino, kurze blaue Hose, Turnschuhe",
  Mama: "Mama: lange wellige braune Haare, lila Strickjacke, weißes Shirt, Jeans",
  Papa: "Papa: kurze braune Haare, kurzer Bart, offenes Hemd über weißem T-Shirt, Jeans",
  Teddy: "Teddy: brauner Kuschelbär mit hellblauem Halstuch"
};

const BEISPIEL = (pt) => {
  const t = (de, p) => JSON.stringify(pt ? { de, pt: p } : { de }).replace(/":"/g, '": "').replace(/","/g, '", "').replace(/^\{/, "{ ").replace(/\}$/, " }");
  return `{
  "format": "erlebnisbuch-1",
  "titel": ${t("Lio und der kleine Mond", "Lio e a pequena lua")},
  "untertitel": ${t("Eine Gute-Nacht-Geschichte", "Uma história de boa noite")},
  "ort": "rakete",
  "farbe": "#2F6FB5",
  "cover": { "bild": "00.jpg", "breite": 1254, "hoehe": 1254, "fokus": [50, 40], "punkte": [
    { "x": 78, "y": 20, "r": 11, "ton": "spieluhr", "wort": ${t("der Mond", "a lua")} }
  ] },
  "szenen": [
    {
      "bild": "01.jpg", "breite": 1254, "hoehe": 1254,
      "titel": ${t("Der Mond winkt", "A lua acena")},
      "text": ${t("Lio schaut aus dem Fenster. Der Mond winkt ihm zu!", "O Lio olha pela janela. A lua acena para ele!")},
      "stimmung": "sterne",
      "punkte": [
        { "x": 78, "y": 20, "r": 12, "ton": "spieluhr", "wort": ${t("der Mond", "a lua")} },
        { "x": 22, "y": 70, "r": 10, "ton": "quietsch", "wort": ${t("der Teddy", "o ursinho")} },
        { "x": 48, "y": 45, "r": 14, "ton": "lachen", "wort": ${t("Lio", "Lio")} }
      ],
      "spiel": { "art": "finde", "frage": ${t("Wo ist der Mond?", "Onde está a lua?")}, "x": 78, "y": 20, "r": 15 }
    }
  ]
}`;
};

/** Ohne Angaben entsteht die allgemeine Fassung: einmal in ChatGPT hinterlegen, danach nur noch das Thema schreiben. */
export function baueAuftrag({ thema = "", figuren = Object.keys(FIGUREN), szenen = 8, pt = true } = {}) {
  thema = thema.trim();
  const f = figuren.map((n) => "- " + FIGUREN[n]).join("\n");
  return `Du machst Erlebnisbücher für meinen dreijährigen Sohn. Sie laufen in meiner eigenen App: links das Bild, rechts der Text, den ich vorlese. Mein Sohn tippt auf Dinge im Bild, dann bewegen sie sich und machen Geräusche. Halte dich exakt an dieses Format, sonst kann die App das Buch nicht öffnen.

THEMA
${thema || "Schreibe ich dir im Chat. Fehlt es, schlag mir drei Ideen vor."}

ABLAUF
1. Schreib nur die Geschichte: Titel und ${szenen} Szenen${thema ? "" : " (außer ich nenne eine andere Zahl)"}. Warte auf mein OK.
2. Mach dann alle Bilder einzeln nacheinander: zuerst das Titelbild, dann Szene 1, 2, 3 … Nie mehrere Szenen in einem Bild.
3. Sieh dir jedes fertige Bild an, miss die Tipp-Punkte aus und schreib buch.json.
4. Prüfe alles (siehe PRÜFEN) und gib mir EINE ZIP-Datei.

GESCHICHTE
- Pro Szene 2 bis 3 kurze Sätze, höchstens 220 Zeichen. Einfache Wörter, viele Geräusche („Platsch!“).
- Warm, lustig, gutes Ende, nichts Gruseliges. Szenentitel höchstens 25 Zeichen.
- ${pt ? "Alle Texte doppelt: Deutsch (de) und brasilianisches Portugiesisch (pt)." : "Alle Texte nur auf Deutsch (de)."}

FIGUREN (in jedem Bild genau gleich; nimm nur, wer vorkommt)
${f || "- Denk dir passende Figuren aus und beschreibe sie einmal genau."}
Hänge ich ein Bild an, übernimm daraus Figuren und Stil.

BILDER
- Immer quadratisch 1:1, mindestens 1024 × 1024, höchstens 1600 × 1600 Pixel. Nicht künstlich vergrößern.
- Warme, bunte 3D-Bilderbuch-Zeichnung, weiches Licht, in allen Bildern derselbe Stil.
- KEIN Text, keine Buchstaben, keine Zahlen, kein Rahmen.
- 3 bis 5 große, klar erkennbare Dinge zum Antippen, mit Abstand zueinander. Nichts Wichtiges am Rand oder in der Ecke oben links (dort liegt ein Knopf).

DATEIEN
- Ordnername: Buchtitel klein, ohne Umlaute, mit Bindestrichen, z. B. lio-kleiner-mond.
- In der ZIP liegt genau dieser Ordner, darin nur: buch.json, 00.jpg (Titelbild), 01.jpg (Szene 1), 02.jpg (Szene 2) …
- Bilder als JPG (RGB, Qualität 88), buch.json als UTF-8.

BUCH.JSON
- x, y = Mitte des Gegenstands in Prozent vom Bild (0/0 = oben links, 100/100 = unten rechts), zwischen 10 und 90. r = halber Durchmesser in Prozent der Bildbreite, 7 bis 15.
- punkte: 3 bis 5 pro Szene. wort: mit Artikel.
- ton, nur diese: ${KLANG_LISTE.join(", ")}. (sirene = Feuerwehr, drache = auch Dino, knack = abbeißen)
- stimmung, nur diese (darf fehlen): ${STIMMUNGEN.join(", ")}.
- ort, nur diese: ballon, haus, pilz, rakete, baum. farbe: kräftig, als #RRGGBB.
- cover.fokus: Gesicht der Hauptfigur im Titelbild [x, y].
- spiel: genau eins pro Szene, abwechseln. frage: höchstens 40 Zeichen.
  - "finde": x, y, r
  - "zaehle": x, y, r, "anzahl" (3 bis 5), "ton". Oder mehrere Dinge: "ziele": [[x, y], …], r
  - "reihenfolge": "ziele": [[x, y], …] (3 bis 4, in der richtigen Reihenfolge), r
  - "wische": "decke" (nur ${DECKEN_LISTE.join(", ")}), "ton"
  - "bringe": "ding" (EIN Emoji), Ziel als x, y, r
- In Texten nie das Zeichen ", sondern „ und “.

PRÜFEN (mit Python, vor der Abgabe)
- buch.json lässt sich laden. Zahl der Bilder = Szenen + 1. Namen stimmen. Alle Bilder quadratisch. breite und hoehe stimmen.
- Alle Namen bei ton, stimmung, ort, art und decke stehen in den Listen oben.
- Zeichne die Kreise aller Punkte und Spiele auf Kopien der Bilder, sieh sie dir an und verschiebe, was danebenliegt. Die Kopien gehören nicht in die ZIP.
Klappt die ZIP nicht: gib mir buch.json als Codeblock und die Bilder einzeln.

GITHUB (nur wenn du dort schreiben darfst, z. B. als Codex)
- Repo: HeTec-IT/Kinderbuch, auf dem Branch, auf dem es buecher/liste.json gibt.
- Lege den Ordner unter buecher/ ab, also buecher/lio-kleiner-mond/buch.json.
- Hänge in buecher/liste.json unter "buecher" an: { "id": "repo-lio-kleiner-mond", "ordner": "lio-kleiner-mond", "stand": 1, "reihe": höchste Zahl + 1, "titel": "Lio und der kleine Mond", "szenen": ${szenen} }
- Bei Änderungen an einem vorhandenen Buch: dort stand um 1 erhöhen. Sonst nichts ändern. Als Pull Request abgeben.

GENAU SO SIEHT buch.json AUS (Beispiel, hier nur mit einer Szene)
${BEISPIEL(pt)}`;
}
