# Partikelverse 3D — Weg zur Hochbrücke

Modulares Three.js-Spiel mit eigener 3D-Stadt (`assets/city_level.glb`), prozeduralem Arena-Routen-System und 4-Stufen-Partikel-Evolution.

## Spielablauf
1. **Start gegenüber der Brücke (Ost-Stadt):** Du startest auf Stufe 1 (*Erwachen*) in einer zufällig gewählten Ost-Arena (*Ost-Strand*, *Nordost-Promenade* oder *Südost-Bucht*).
2. **Arena öffnen & neuer Pfad:** Nach jeder besiegten Welle öffnet sich die Barriere, ein leuchtender Partikel-Pfad führt dich kollisionsfrei durch die Straßen zur nächsten Arena, und die Live-Minimap zeigt dir deine Route.
3. **27 verschiedene Wege:** Jeder Run würfelt eine neue Route durch die Stadt (ohne direkte Wiederholung des vorigen Laufs).
4. **Endkampf auf der Hochbrücke:** In Arena 4 läufst du die ansteigende Brückenrampe hinauf zum Bosskampf auf Stufe 4 (*Symbiose*).

## GitHub Pages Deployment
Alle Dateien aus diesem Paket direkt ins Hauptverzeichnis des Repositories (`partikelverse/`) entpacken, in VS Code committen und synchronisieren (`Sync Changes`).
