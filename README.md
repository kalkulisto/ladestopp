# Ladestopp

Zum Ausprobieren: https://kalkulisto.github.io/ladestopp/ (Testphase, ohne Gewähr)

PWA, die für den Hyundai Ioniq Elektro (28 kWh) Schnelllader entlang einer Route heraussucht.

## Starten

Voraussetzung: Node.js 22.12 oder neuer.

```bash
npm install
npm run dev      # http://localhost:5173, im WLAN auch über die angezeigte Netzwerkadresse
npm test         # Tests für Planung und Filter
npm run build    # fertige App im Ordner dist/
```

Echte Ladestationen lädt `npm run stations` (rund 56 MB Download, Ergebnis: `public/stations.json`).
Ohne diese Datei läuft lokal die Demo: feste Strecke Köln–Hamburg mit erfundenen Ladestationen.

Standortabfrage und Installation als App verlangen HTTPS oder `localhost`. Über die
WLAN-Adresse (`http://192.168…`) funktioniert beides nicht. Auf dem Handy also erst nach dem Hosten.

## Datenquellen

Ladestationen in Deutschland kommen aus dem Ladesäulenregister der Bundesnetzagentur (CC BY 4.0). Die GitHub Action
lädt es bei jeder Veröffentlichung und einmal im Monat neu. Passt das Format nicht mehr, bricht sie ab, und die alte Version bleibt online.

| Schlüssel (beide freiwillig) | Wofür | Registrierung |
|---|---|---|
| OpenRouteService (HeiGIT) | Route und Adresssuche mit festem Kontingent | https://account.heigit.org |
| Open Charge Map | Ladestationen im Ausland | https://openchargemap.org/profile/applications |

Ohne ORS-Schlüssel nutzt die App den OSRM-Demoserver und Photon. Beide sind frei, aber ohne Garantie.

Die Schlüssel trägst du in der App unter „Einstellungen“ ein. Alternativ geht `.env.local` (Vorlage: `.env.example`).
Werte aus `.env.local` stehen lesbar im gebauten JavaScript, also nicht für öffentliches Hosting verwenden.

ORS läuft seit 2026 unter `api.heigit.org`. Die alte Adresse `api.openrouteservice.org` aus vielen Anleitungen ist abgekündigt.

## Veröffentlichen

Jeder Push auf `main` testet, baut und veröffentlicht die App über `.github/workflows/deploy.yml` auf
https://kalkulisto.github.io/ladestopp/. Einmalig nötig: im Repo unter Settings > Pages die Quelle „GitHub Actions“ wählen.

## Baustein für die Nils-App

`npm run build:nils` erzeugt in `dist-nils/` den Reiter „Route“ für `kalkulisto/ioniq-laderechner`. Die drei Dateien kommen dort in den Ordner `route/`.
Nils schickt den Ladestand per `postMessage` (`src/lib/nils.ts`). Die Ladestationen lädt der Reiter von der Ladestopp-Seite,
deshalb muss dieses Repo samt GitHub Pages bestehen bleiben.

## Struktur

```
src/
  config/vehicle.ts        Fahrzeugprofil, Anbieter, Suchradius
  types.ts                 gemeinsame Datentypen
  lib/planner.ts           Ladeplanung (reine Logik, getestet)
  lib/geo.ts               Entfernungen, Punkte auf der Route
  lib/nav.ts               Links zu Google Maps und Apple Karten
  lib/settings.ts          API-Schlüssel laden und speichern
  services/geocoding.ts    Adresse zu Koordinaten, Standort
  services/routing.ts      ORS oder OSRM
  services/register.ts     Ladesäulenregister: Laden und Suche
  services/chargers.ts     Open Charge Map für das Ausland
  services/mock.ts         Demodaten
  components/              Formular, Karte, Akkuverlauf, Stoppliste, Einstellungen
  App.tsx                  Ablauf und Layout
scripts/                   Registerdaten herunterladen und aufbereiten
```

## So wird geplant

1. Aus Akkustand und Verbrauch folgt der Punkt, an dem der Mindest-Akkustand erreicht ist.
2. Dort sucht die App im Umkreis von 5 km: CCS, mindestens 100 kW, bevorzugte Anbieter (in der App wählbar, ohne Auswahl zählen alle).
3. Säulen, die nur unter dem Mindest-Akkustand erreichbar wären, fallen weg. Die Anfahrt zählt mit.
4. Mit „Nur autobahnnah“ zählen nur Säulen mit höchstens 3 km Umweg, hin und zurück.
5. Ohne Treffer rückt die Suche in 8-km-Schritten Richtung Start, höchstens sechsmal.
6. Findet sich so nichts, lässt die App erst größere Umwege und dann andere Anbieter zu, jeweils mit Hinweis.
7. Spart höheres Laden (bis 94 %) einen späteren Stopp, weist die App darauf hin.
8. Ab der gewählten Säule geht es mit „Laden bis“ weiter, bis am Ziel mindestens der Wert aus „Mindestens am Ziel“ übrig bleibt.
   Reicht „Laden bis“ dafür nicht und gibt es keine weitere Säule, plant die App am letzten Stopp höher (bis 94 %).

Reicht der Akku nicht bis zur ersten Säule auf der Strecke, schlägt die App den nächsten Schnelllader im Umkreis von 15 km um den Start vor.
„Schnelllader in der Nähe“ listet die zehn nächsten Säulen im Umkreis von 25 km um Startfeld oder Standort, alle Anbieter.

Nicht berücksichtigt: Höhenprofil, Tempo, Wind, Belegung und Preise. Umwege sind aus der Luftlinie geschätzt (Faktor 1,3).

## Umsetzungsplan

- [x] Phase 1: Grundgerüst, Demodaten, Ladeplanung, Karte, Liste, Navi-Übergabe, PWA
- [ ] Phase 2: Mit echten Schlüsseln prüfen, zwei bis drei bekannte Strecken gegen ABRP vergleichen, Verbrauchswerte anpassen
- [ ] Phase 3: Hosten (z. B. GitHub Pages) und auf dem Handy installieren
- [ ] Phase 4, nach Bedarf: Höhenprofil, Ortsvorschläge beim Tippen, gespeicherte Ziele, Ladezeit je Stopp

## Bekannte Punkte

- `npm audit` meldet vier mittlere Hinweise in `workbox-build` (über `vite-plugin-pwa`). Sie betreffen nur den Build, nicht die ausgelieferte App.
- Beide Datenquellen verlangen die sichtbare Nennung. Sie steht unter der Stoppliste.
- „In Navi öffnen“ startet die Zielführung zu einer Säule. „Ganze Route in Google Maps“ übergibt das Ziel mit allen Stopps (höchstens neun) und wird dort von Hand gestartet.
- An Autobahnraststätten kann eine vorgeschlagene Säule auf der Gegenseite liegen. Die Fahrtrichtung ist in den Daten nicht enthalten.
