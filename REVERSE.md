# SimEarth (Maxis 1990/91) – Befunde (Stand 17.12.2026, Schritte 1 bis 3)

Vorlage: `orig/win/WGAIA.EXE` (Windows 3.x, NE, 21 Segmente, Copyright 1991). Gegenprobe: `orig/dos/simearth.exe` + `sim.ovl`.
Adressen wie in Ghidra: Codesegment n = `1000+8*(n-1)`, Daten 1088/1090/1098, DGROUP = 10a0. Namen in `labels.csv`
(`?` im Kommentar = Deutung noch unsicher).

## Segmente
| Segment | Bytes | Inhalt |
|---|---|---|
| 1000 | 30 K | WinMain, Fenster, Zeitgeber, Menüs, Meldungen |
| 1008 | 17 K | Microsoft-C-Laufzeit, Kommazahl-Bibliothek |
| 1010 | 21 K | Bearbeiten-Fenster, Werkzeuge, Infofenster |
| 1018/1020 | 7 K | Globus |
| 1028 | 23 K | Karte, Globus, Anzeige |
| 1030 | 21 K | Diagramme, Berichte, Modellregler, Gaia-Gesicht |
| **1038** | **33 K** | **Simulation: 87 Funktionen, kein einziger Windows-Aufruf** |
| **1040** | 1 K | Datum |
| **1058** | 7 K | neuer Planet, Szenarien, Zeitalterwechsel, Zufallszahlen |
| 1048/1050/1060/1068/1070/1078 | 54 K | Fenstersystem, Zeichnen, Archive, Laden/Speichern, Schnappschuss |

Simulationskern = 1038 + 1040 + Teile von 1058 + SetHistory: 104 Funktionen, 38,6 KB von 221 KB Code.

## Zustand des Planeten
Tabelle `10a0:0af6` (`py -3 tools/ne.py save`): alle Variablen eines Spielstands, 41 KB; Laden/Speichern `1078:0000/026c`.
- `tileMap` u16[128][64]: Bit 0-4 Höhe, 5-7 Biom, 8-9 Stadtgröße, 10-12 Technikstufe, 13 Terraformer, 14 dünn besiedelt, 15 Ozean
- `lifeMap` u8[128][64]: obere 4 Bit Klasse, untere 4 Bit Art
- u8[64][32]: seaTemp, seaCurrent, magmaMap, eventMap, airTemp (°C = (v-70)/4), rainMap, windMap
- Gase (long): N2, O2, Staub, H2O, CO2, CH4; Reglerwerte `1098:4d16`[40] -> `ApplySliders`
- Zufallsgenerator `SGIRand`: 5 Worte in `10a0:43f6`, stehen im Spielstand -> Läufe sind exakt wiederholbar

## Ablauf
`TimerTick` (55 ms, Teiler = Geschwindigkeit): `DoGAIASim` -> Energiekonto -> `DoEvents`. `DoGAIASim` verteilt nach `TimeScale`:
1 Geologie (20 Schritte, 7,5 Mio. Jahre je Schritt), 2 Evolution (18, 250.000), 3 Zivilisation (16, 10), 4/6 Technik/Terraforming
(16, 0,1), 5 Daisyworld. Ende bei 10.000 Mio. Jahren.

## Trennung Simulation / Anzeige
- Planetenvariablen schreiben nur: 1038, 1040, 1058, die Werkzeuge (1010), die Regler (1030), das Ereignis-/Spielmenü (1000:47e8)
  und Laden (`py -3 tools/writers.py`).
- Aus der Simulation nach außen gehen nur Meldungen (`UI_*`, `SetHistory`, `ShowHint`), kein Rückgabewert fließt zurück.
- Fallen: (1) `YieldToWindows` mitten im Simulationsschritt: im Original können Klicks dazwischenfunken, im Port nicht nachbauen.
  (2) Das Gaia-Gesicht (`1030:4732`) benutzt `SGIRand`: ein offenes Gaia-Fenster verändert im Original den weiteren Verlauf.
  Beim Vergleich geschlossen halten, im Port eigener Generator. (3) `DoEvents` läuft auch bei TimeScale 0.
- Kommazahlen nur in DoGasCycle, UpdateAtmosphere, GasToGraphScale: `(long)(x*C+D)`, abgeschnitten; C/D in `10a0:6adc`, `6b36-6b5e`.

## DOS gegen Windows
- Regeltabellen `10a0:39c0-4700`: bytegleich (nur 8 Startwerte bei 4677 abweichend).
- Code: 85 verglichene Funktionen von 1038, alle in gleicher Reihenfolge gefunden, 94 % gleich (Eichung an fremdem Programm: 7,5 %).
  55 ohne abweichende Konstante; bei den übrigen: Textadressen, Sprungtabellen, Compiler-Varianten. Einzeln im Maschinencode/Token-Vergleich
  geprüft: DoEvents, SimHints, ApplyEvent, SeaCurrentStep, CivEconomy, DoGasCycle, SimGeologic/Evolution/Daisy, CityAdjustPop, SGIRand, SimCivilization, SimTechnology, EarthDriftApply.
- Echte Unterschiede (beide in `NewPlanet`, Windows korrigiert): DOS löscht `biomeHistory` nicht (leere Schleife, sim.ovl 02dc9);
  DOS setzt `10a0:429c` (Daisyworld) nicht auf 1 zurück. Anzeige: Jahr modulo 1000 (DOS) statt 10000 (Windows).
- Bewiesen in Schritt 2 (siehe unten): beide Programme rechnen Schritt für Schritt bytegleich.
=> Windows ist die Vorlage.

## Offen
- [x] Regler: 0 Vulkane, 1 Erosion, 2 Meteore, 3 Drift, 4 Kernhitze, 5 Kernbildung, 6 Achsneigung; 10 Sonne, 11 Wolkenalbedo, 12 Treibhaus,
      13 Wolkenbildung, 14 Regen, 15 Oberflächenalbedo (ohne Wirkung in der Simulation), 16 Luft-Meer-Austausch; 20 Wärmetoleranz, 21 CO2-Aufnahme,
      22 Vermehrung, 23 Fortschritt, 24 Mutation; 30-34 Arbeit je Energiequelle, 35-39 Investitionen. Beschriftung im Spiel noch gegenprüfen
- [ ] C-Fassung auf ARM64 laufen lassen (baut mit dem NDK, noch nicht auf dem Tablet geprüft)
- [ ] Alle Fenster, Menüs und Werkzeuge für die Touch-Oberfläche erfassen

## Schritt 2: Das Original als Schiedsrichter (17.12.2026)
- `tools/emu.py`: WGAIA.EXE in Unicorn (Real Mode, Segmente frei platziert, Relokationen gesetzt). Nativ laufen Simulation, Datum, neuer
  Planet, Spielstart (1000:47e8), Zeitgeber (1000:07aa), C-Laufzeit. Alles andere = Attrappe (INT F0 + RETF, protokolliert). ~7 ms je Tick.
- `tools/dosemu.py`: simearth.exe + sim.ovl als zweiter Zeuge. Nachlader ist PLINK/RTLink: Abschnittstabelle Image 0x2a850
  (Position/16, Größe/16, Relokationen), Sprungstellen 29fb:0c84 ff. (E8 Lader, EA Ziel, Abschnittsnummer). Simulation = Abschnitte 0x12-0x17, 0x1b.
- Spielstand-Tabelle in DOS (Image 0x584aa): dieselben 100 Einträge, gleiche Reihenfolge und Größe = gleiches Dateiformat (40.987 Bytes).

### Nachweise
- Störtest (`verify_env.py`): Zufallsmüll in allen Rückgabewerten der Attrappen und im Stapel ändert kein Byte (11 Startvarianten).
- Windows gegen DOS (`witness.py`, `witness2.py`): 15 Läufe, 6.000 Ticks, nach jedem Tick der ganze Spielstand bytegleich: Zeitalter 1-4,
  Daisyworld, zufällige Regler, Spielerereignisse, Übergang Geologie -> Evolution. Nicht mit DOS verglichen: Szenarien mit Kartendaten (5-10).
- Abdeckung (`cover.py`, `cover2.py`): 89,5 % der Befehle in 1038; Rest vor allem Scherz-Codes (7aa4 ff.), Anzeigehilfen, ungenutzte Reste.

### Versteckter Zustand
- Der Spielstand ist unvollständig: Nach Speichern/Laden läuft das Original anders weiter. Es fehlen u. a. Wärmepuffer 1090:2a02, Mittelwerte für
  Krieg/Seuchen/Verschmutzung (3290, d92e, f4b2, f506, f55e, f566), Geologiezähler 1098:c87e, Kartenbild der Erddrift 1090:93fc, Daisyworld 10a0:429c.
- Vollständige Liste `docs/state.txt` (53 Bereiche). Probe: Spielstand + Liste in ein frisches Spiel kopiert läuft identisch weiter (11 Varianten).

### Referenzläufe
- `py -3 tools/ref.py` -> `bin/ref/*.json.gz`: 13 Läufe, 6.300 Ticks, Startzustand, MD5 je Tick, voller Zustand alle 50 Ticks.

## Schritt 3: Simulation in C (17.12.2026)
- `port/sim/`: 2.470 Zeilen C11 ohne Ein-/Ausgabe. Zustand in `P` (Planet), Regeltabellen in `T` (aus dem Spielprogramm geladen, nicht im
  Quelltext). `state.h/.c` erzeugt `tools/gen_state.py` aus `types.csv` (Name, Typ, Originaladresse = einzige Quelle der Wahrheit).
- Schnittstelle: `new_game`, `sim_timer_tick`, `start_event`, `apply_sliders` …; Meldungen nach außen über `sim_msg`, Karten über `sim_res`.
- Übersetzungsschalter: `-fwrapv` (Überläufe wie im Original) und `-ffp-contract=off` (kein FMA auf ARM) sind Pflicht.

### Nachweise (jede Variable, auch der versteckte Zustand)
- `chk.py`: 88 Funktionen einzeln gegen das Original, echte Zustände. `fuzz.py`: zusätzlich gestörte Zustände, rund 50.000 Proben.
- `runall.py 2500 8`: 88 Spiele, 220.000 Ticks, alle Szenarien, halbe mit Eingriffen, Abweichungen 0; zwei Planeten durch alle Zeitalter bis Ende.
- `msgcmp.py`: 3.430 Meldungen, gleiche Reihenfolge und Argumente. `chk_tick.py`: Energiekonto und Technik-Meldungen.
- Abdeckung (gcov) der C-Fassung: alles bis auf drei triviale Zeilen, diese in `chk_tick.py` geprüft.
- Einzige bekannte Abweichung: Daisyworld-Schritt bei Lufttemperatur über 247 schreibt im Original vor das Feld (Biom -1). Im Spiel nicht
  erreichbar (Daisyworld begrenzt auf 240), im Port abgefangen.

### Eigenheiten des Originals, absichtlich übernommen (im Quelltext mit „sic“)
- Geländeerzeugung spiegelt am linken Rand statt umzulaufen; `driftDepth` zählt unbegrenzt abwärts und läuft über.
- Meer/Luft-Austausch der Südhalbkugel fragt die Kachel eine Spalte weiter östlich ab.
- Erdbeben prüft die Kachel mit halbierten Koordinaten auf Ozean; Meteor am Kartenrand schreibt hinter die Lebenskarte.
- Ereignisse: 0 Hurrikan, 1 Flutwelle, 2 Meteor, 3 Vulkan, 4 Atombombe, 5 Feuer, 6 Beben, 7 Krieg, 8 Strahlung, 11 Seuche, 12 Smog.

# Schritt 4: Oberfläche des Originals (Inventur, 17.12.2026)
**Menüs:** Datei (Neuer Planet, Laden, Speichern, Sichern als, Snapshot, Verlassen) · Fenster (Edit, Karte, Globus, Gaia, Geschichte, Report, Tutorial,
Glossar) · Modelle (Geo, Atmo, Bio, Zivilisation) · Graphik (Luftprobe, Biome, Lebensformen, Technik) · Optionen (Zu Ereignissen, Hintergrund
aktualisieren, Editierbildschirm komprimieren, Musik, Toneffekte, Mitteilungen, Autoscroll, Sichern) · Geschwindigkeit (Schnell, Gemäßigt, Langsam, Pause,
Datum relativ/absolut) · Tonkontrolle (Tonmonitor, Datensong, Höhenlage, Luft, Niederschlag, Meer, Biome, Leben, Zivilisation). Tempo: Teiler 3/20/50 x 55 ms.

**Werkzeuge und Kosten:** Ansiedeln (Klasse k: (k+1)*35, Städte n*500, Terraformer 500, Monolith 2500, Eis-Meteor 500), Höhe 50 (streut bis 3 Kacheln),
Ereignis 50, Bewegen 30, Biom 50 (ab Biom 2 nur an Land, sonst wortlos nichts), Überprüfen 5, Leben ausrotten. Tiere ab Klasse 2 erst ab Evolution, Städte 1-3 ab
Zivilisation, 4-7 ab Technik, keine in der Blumenwelt. Überprüfen zeigt „Thriving/Dying“ per BiomeForTile (1010:2825) und zählt dabei biomeSeq weiter.

**Kachelwahl im Editierfenster (Reihenfolge):** Ereignis 0x90 ff. (2x2) · Mensch h=(t>>8)&0x3f: Terraformer (h&7)+0x72, Reisende auf See (h>>2)+0x5f, h<5
sapientIcon, sonst h+0x40 · Leben +0x160 (Biom 1: 0x31) · Biom 0x30+b (Blumenwelt 0x78+b) · Meer nach Tiefe <3 0x42, <6 0x41, sonst 0x40 · Land Höhe 0-31.
Ebenen: Luft/Regen/Meer (v>>5)+0x20, Wind 0x27+w, Strömung 0x37+c, Magma (m&15)+0x28. Symbole: Ereignisse 0x66+Typ, Höhe auf/ab 0x8e/0x8f, Hand 0x43, Lupe 0x30.

**Regler** (sliders, 0-15): 0 Vulkane 1 Erosion 2 Meteore 3 Drift 4 Kernhitze 5 Kernbildung 6 Achse · 10 Sonne 11 Wolkenalbedo 12 Treibhaus 13 Wolken 14 Regen
15 Bodenalbedo 16 Luft-Meer · 20 Wärmetoleranz 21 CO2-Aufnahme 22 Vermehrung 23 Fortschritt 24 Mutation · 30-34 Energie · 35-39 Verwendung.
**Verlauf** history[i*32]: 1 Krieg 2 Seuche 3 Schmutz 4 Meer 6 Luft 7 Regen 9 Bevölkerung 10 Biomasse 11 Vielfalt 12 fossil 13 atomar 14 Nahrung 15 CO2 16 O2 17 CH4.

**Grafik (HCEGAIA):** Typ 2/15 u8 bpp, u16 size/w/h, 4bpp, unten zuerst; Typ 9/950+951 Kacheln 16x16, oben zuerst; Typ 11/21 Schrift 8x14 cp437.
Bilder: 1001-1004 Modelltafeln (englisch beschriftet, auch in der deutschen Fassung), 1007 Startmenü, 1009 Zeitalter, 7000-7008 Biome, 8000-8015 Tiere, 8100-8106
Terraformer, 8150-8156 Blumen, 8501-8507 Städte, 13000-13006 Geschichte, 17000-17015 Münder, 18000 Gaia, 19000-19012 Augen; Typ 15: 4-9 Werkzeuge,
261-272 Kartensymbole. Deutsche Texte: language.dat Typ 4 (1004, 1007, 1008 Hinweise, 1009 Geschichte).

**Reglerkosten** (1030:3dab): Klick = eine Stufe 30, Ziehen 150; Mars/Venus: nur Zivilisation (30-39) beweglich.
**Report** (1030:1c3e): Gesicht Lebensfreundlich = lifeSurvival/pReproduce/2 + 0x81 (Terraforming ohne /2), Wachstum nach co2Shortage (0 gut, <-70 schlecht), Lebensraum
0x80+biomeCityMax, Wirkung % = energyPool*500/(pWork*Einwohner), Verwendung = pInvest*Summe/1000. **Luftdruck** (1030:0c3d) = (atmTotal/320000)^2.
**Drift-Film**: altHistogram = 16 Bilder zu 64x32 Bit Meer/Land, Bild 0 = jetzt. **Verlauf**: senkrechter Strich bei historyPos = Epochenwechsel.
**Gaia** (1030:4732, alle 605 ms): vier Zähler zu 20 (1 wütend, 2 froh, 3 traurig, 4 verwundert), Vorrang 1,3,4,2; Augen 19000+n (1-8 Richtung ab oben gegen den
Uhrzeiger, 9 halb, 10 zu, 11/12 gepiekst), Brauen 19500+n, Münder 17000+n; Lage im Bild 18000: Brauen 89/24, Augen 90/36, Mund 93/62. Prüft reihum Temperatur <20/>230,
Biomasse >220, Krieg >50, Schmutz >10. Fehler im Original: Biomasse zeigt Satz 4 „Nice Try“ statt 3 „I like lots of Biomass“.
**Ton**: Typ 5, 4 Byte je Ereignis (u16 Zeit, 64 Einheiten je Takt zu 1193182/0x4800 Hz; Tonhöhe<<2|Stimme, 0 = aus, 0xfe Ende, 0xff von vorn; Instrument<<4|Lautstärke).
Windows spielt das über SOUND.DRV (Einheit 0,1 ms, 2,4-mal so schnell), DOS über den AdLib-Treiber (Handler 22eb:0598, Instrumente 22eb:00aa, 16x56 Byte, 0-12 gültig, Tonhöhe 48 = C4).
Lieder: 1 Titel, 2 neue Klasse, 3 Technik, 5 Startmenü, 6 Geschichte, 7 Warnung, 19 Epochenwahl, Szenario 4→15 5→11 6→13 7→14 8→17 9→16 10→18 11→20.
Geräusche: Ereignis 10a0:64aa, Leben 10a0:05f4, Pieksen 10a0:397e; 1000:51e0 kurzer Ton, 1000:5168 Signal; Tonmonitor alle 15,1 s, Datenwert 1000:5281.
**Deutsche Texte** language.dat Typ 10: 112 Hilfetexte (100-105 Werkzeuge, 110-122 Anzeigen, 200-219 Karte, 300-307 Menüs, 500+Regler, 3000-3003 Stufen, 3000+Szenario,
12700 ff. Berichte), 1000 Tutorial, 20000 Glossar (83 Einträge).

**Nachtrag 18.12.2026 (Abgleich Funktion für Funktion):**
Auskunft (1010:2f7d, 32d6): Temperatur (v-70)/4, Mars -50, Venus +200; Höhenstufe 500 m, Mars 900 m; Ereignis = eventMap>>4, gültig wenn &15.
Ortsnamen (1028:2e5f): Bilder 19700 ff., Lage 10a0:1be2/1c36 in 4 Punkten je Kachel; Mars 0-7, Venus 10-16, Erde 19-25 (bis 4502 Mio.), Kambrium 27-28 (bis 4031), 29
(bis 4300), Stag 30-31; Plattennamen 32-40 ohne Aufrufer. Kern (1028:51af): cm = pCoreForm*Mio. Jahre, Moho R-R*cm/4000/300, Mantel R-R*cm/2000/300, Kern R*cm/600/300.
Kartenkurve (1028:23a0): history[Karte*32], nur Karten 4, 6, 7, 9, 10, 11. Spielstand *.PLA (1078:0000) = 100 Blöcke der Tabelle 10a0:0af6, 40.987 Byte, DOS gleich;
Name ab Byte 2 (22 Zeichen). Geheimwörter (1038:7aa4): smoo, rand, erad, FUND, joke; JOKE im Gaia-Fenster (1000:0af6) zeigt die Danksagungen.
Nicht übernommen: Kopierschutz-Frage, GAIA.SEC-Datenausgabe (Entwicklerhilfe), Fensteroptionen.

## Offen
- [x] Werkzeuge gegen 1010:407f, Bewegen, Ausrotten, Speichern, Ton, Hilfe, Glossar, Einführung, Android-App
- [x] Lauf auf dem Tablet: Tempo, Tonausgabe läuft an, Finger, Galerie-Bild, Tastatur, Abschießen (18.12.2026)
- [x] Klang der Musik und Geräusche: angehört und passend (18.12.2026, AdLib-Instrumente)
- [ ] Bedienung im Alltag; Ersatzklang ohne DOS-Fassung
