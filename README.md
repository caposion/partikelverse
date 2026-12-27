# Partikel-Arena 3D — Modulares Handy-Projekt (Zero-Build)

Dieses Projekt nutzt **native ES-Module** (`type="module"`) ohne Build-Schritt, ohne Node.js und ohne PC.

## Schnellstart am Smartphone (Android)

### Option A: Lokal & Offline (am einfachsten mit **Acode** oder **Spck Editor**)
1. `partikel-arena-mobile.zip` entpacken (z. B. in `Dokumente/partikel-arena`).
2. **Acode** (oder **Spck Editor**) öffnen und den Ordner `partikel-arena` laden.
3. `index.html` antippen und auf den **Play-Button (Live-Server)** drücken.
4. Fertig — das Spiel läuft direkt im Handy-Browser im Vollbild.

### Option B: Überall spielbar mit **GitHub Pages**
1. Neues Repository auf GitHub anlegen und den Inhalt von `partikel-arena/` hochladen.
2. Unter **Settings → Pages** den Branch `main` aktivieren.
3. Deine Live-URL im Browser öffnen und über „Zum Startbildschirm hinzufügen“ wie eine App installieren.

## Modul-Übersicht (Wo wir was ändern)

- `index.html` — Grundgerüst, HUD, Blind-Reveal-Editor, Tätowierer-Modal
- `style.css` — Komplettes Styling inkl. Dual-Stick Mobil-HUD
- `src/state.js` — Zentraler Spielzustand (Spieler, Gegner, Eingaben)
- `src/main.js` — Einstiegspunkt & Haupt-Spielschleife
- `src/data/universeData.js` — Archetypen, 6 Wege, 10 Talente, Meisterschaften, Presets & `localStorage`
- `src/data/dnaEngine.js` — 80/20-Evolution (Mulberry32-PRNG), DNA-Codes, Synergien, Konflikte, Werte
- `src/world/arena3d.js` — **EINGEFROREN:** 34×34 Hafen-Arena, Beleuchtung, Regen, 7 Deckungen, 3 Pfützen, 2 Trafos
- `src/world/characterMesh.js` — 3D-Charaktermodelle, Waffen je Stufe, sichtbare 3D-Male/Narben, Symbiose-Aura
- `src/combat/combatSystem.js` — Angriffe, Konstrukte, Recycling, Körper-Routing, Gegner-KI, Umwelt-Physik, Schadenszahlen
- `src/combat/evolution.js` — 4 Entwicklungsstufen (Erwachen → Symbiose), Resonanz-XP, Partikel-Gedächtnis & Tätowierer
- `src/ui/hud.js` — Web-Audio-SFX, Floating Combat Text, DPS, Stufen-Banner, Charakterkarten
- `src/ui/controls.js` — Desktop (WASD + Maus) & Mobil (Touch-Sticks + Auto-Aim)
- `src/ui/editorUi.js` — 4-Stufen Blind-Reveal Charakter-Editor + finale 3D-Gesamtdarstellung
