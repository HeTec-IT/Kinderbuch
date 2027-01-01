/* Der Auftrag für ChatGPT: wird im Elternbereich zusammengestellt und kopiert. */
import { KLAENGE, KLANG_LISTE } from "./klang.js";

export const FIGUREN = {
  Lio: "Lio: kleiner Junge (ca. 3–4 Jahre), lockige goldblonde Haare, große braune Augen, gelb-türkis gestreiftes T-Shirt, blaue Jeans, weiße Socken mit blauer Spitze",
  Luan: "Luan: kleiner Junge (3 Jahre), strubbelige dunkelbraune Haare, große braune Augen, weißes T-Shirt mit grünem Dino, kurze blaue Hose, Turnschuhe",
  Mama: "Mama: lange wellige braune Haare, lila Strickjacke, weißes Shirt, Jeans",
  Papa: "Papa: kurze braune Haare, kurzer Bart, offenes Hemd über weißem T-Shirt, Jeans",
  Teddy: "Teddy: brauner Kuschelbär mit hellblauem Halstuch"
};

const BEISPIEL = `{
  "format": "erlebnisbuch-1",
  "titel": { "de": "Lio und der kleine Mond", "pt": "Lio e a pequena lua" },
  "untertitel": { "de": "Eine Gute-Nacht-Geschichte", "pt": "Uma história de boa noite" },
  "ort": "rakete",
  "farbe": "#2F6FB5",
  "cover": { "bild": "00.png", "fokus": [50, 40], "punkte": [] },
  "szenen": [
    {
      "bild": "01.png",
      "titel": { "de": "Der Mond winkt", "pt": "A lua acena" },
      "text": { "de": "Lio schaut aus dem Fenster. Der Mond winkt ihm zu!", "pt": "O Lio olha pela janela. A lua acena para ele!" },
      "stimmung": "sterne",
      "punkte": [
        { "x": 78, "y": 16, "r": 12, "ton": "spieluhr", "wort": { "de": "der Mond", "pt": "a lua" } },
        { "x": 22, "y": 70, "r": 10, "ton": "quietsch", "wort": { "de": "der Teddy", "pt": "o ursinho" } },
        { "x": 48, "y": 45, "r": 14, "ton": "lachen", "wort": { "de": "Lio", "pt": "Lio" } }
      ],
      "spiel": { "art": "finde", "frage": { "de": "Wo ist der Mond?", "pt": "Onde está a lua?" }, "x": 78, "y": 16, "r": 15 }
    }
  ]
}`;

export function baueAuftrag({ thema, figuren = [], szenen = 8, pt = true }) {
  const klaenge = KLANG_LISTE.map((k) => `${k} (${KLAENGE[k].name})`).join(", ");
  const f = figuren.map((n) => "- " + FIGUREN[n]).join("\n");
  return `Du machst mit mir ein Erlebnisbuch für meinen dreijährigen Sohn. Das Buch läuft in meiner eigenen App: Mein Sohn tippt auf Dinge im Bild, dann bewegen sie sich und machen Geräusche. In jeder Szene gibt es ein kleines Mitmach-Spiel.

WORUM ES GEHT
${(thema || "").trim() || "Schlag mir drei schöne Ideen vor und lass mich eine aussuchen."}

FIGUREN (müssen in JEDEM Bild genau gleich aussehen)
${f || "- Denk dir passende Figuren aus und beschreibe sie einmal genau."}

SO GEHST DU VOR
Schritt 1: Schreib mir zuerst nur die Geschichte: Titel und ${szenen} Szenen. Warte dann auf mein OK.
Schritt 2: Mach nach meinem OK die Bilder, eins nach dem anderen: zuerst das Titelbild (00.png), dann Szene 1 (01.png), Szene 2 (02.png) und so weiter.
Schritt 3: Sieh dir jedes fertige Bild genau an und schreib dann die Datei buch.json.
Schritt 4: Pack buch.json und alle Bilder in EINE ZIP-Datei und gib sie mir zum Herunterladen. Wenn das nicht geht: Gib mir buch.json als Codeblock, die Bilder lade ich dann einzeln herunter.

REGELN FÜR DIE GESCHICHTE
- Für Dreijährige: pro Szene höchstens 2 bis 3 kurze Sätze. Einfache Wörter, viele Geräusche („Platsch!“, „Wupp!“).
- Warm, lustig, mit gutem Ende. Nichts Gruseliges.
- ${pt ? "Alle Texte doppelt: Deutsch (de) und brasilianisches Portugiesisch (pt)." : "Alle Texte nur auf Deutsch (de)."}

REGELN FÜR DIE BILDER
- Quadratisch (1:1), warme, bunte 3D-Bilderbuch-Zeichnung, weiches Licht.
- KEIN Text, keine Buchstaben, keine Zahlen im Bild. Kein Rahmen, kein weißer Rand.
- In jedem Bild 3 bis 5 gut erkennbare, große Dinge zum Antippen (Tier, Fahrzeug, Spielzeug, Lampe …), mit Abstand zueinander und nicht ganz am Rand.

REGELN FÜR buch.json
- x und y sind die Mitte des Gegenstands in Prozent vom Bild: x = 0 ganz links bis 100 ganz rechts, y = 0 ganz oben bis 100 ganz unten. r ist der halbe Durchmesser in Prozent der Bildbreite (meist 7 bis 15). Miss das am fertigen Bild ab, nicht raten.
- punkte: 3 bis 5 pro Szene. "wort" ist das Wort, das mein Sohn dann hört, immer mit Artikel.
- ton: nur diese Namen (der Name vor der Klammer): ${klaenge}.
- stimmung (fällt oder schwebt durchs Bild, darf fehlen): sonne, sterne, regen, gewitter, schnee, wind, blaetter, blasen, herzen, noten, funken, konfetti, schmetterlinge, rauch.
- ort (Zeichnung für die Startseite): ballon, haus, pilz, rakete oder baum. farbe: eine kräftige Farbe, die zum Buch passt.
- cover.fokus: wo im Titelbild das Gesicht der Hauptfigur ist, in Prozent [x, y].
- spiel: genau eins pro Szene, immer abwechseln:
  - "finde": Gegenstand suchen. Braucht x, y, r.
  - "zaehle": Gegenstand mehrmals antippen. Braucht x, y, r, "anzahl" (3 bis 5) und "ton". Oder mehrere Dinge zählen: statt x und y dann "ziele": [[x, y], [x, y], …] und r.
  - "reihenfolge": Dinge der Reihe nach antippen: "ziele": [[x, y], …] und r.
  - "wische": etwas wegwischen. Braucht "decke": schaum, matsch, mehl, rauch, nebel, schnee, dunkel oder gewitter. Dazu passend "ton".
  - "bringe": Gegenstand ans Ziel ziehen. Braucht "ding" (EIN Emoji, zum Beispiel 🍎) und das Ziel als x, y, r.
  - "frage": kurzer Satz, den ich meinem Sohn vorlese. ${pt ? "Auch hier de und pt." : ""}

GENAU SO MUSS buch.json AUSSEHEN (Beispiel mit einer Szene):
${BEISPIEL}`;
}
