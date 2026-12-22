# MampfZettel 🥕

Eure gemeinsame Küche: Einkaufsliste, Kochbuch und Wochenplan als installierbare Web-App. Neu aufgebaut mit React, TypeScript, Vite und Supabase. Die bisherige ShopList-App wird weder ersetzt noch verändert.

## Funktionen

- E-Mail/Passwort-Anmeldung, Registrierung und Passwortwiederherstellung; Google-Anmeldung nach Aktivierung des Providers.
- Haushalte gründen und per Einladungscode beitreten; Mitglieder und Verwaltungsübergabe beim Verlassen.
- Gemeinsamer Einkaufszettel mit Schnelleingabe, Mengenaggregation, Kategorien, Gekauft-Markierung und Einkaufsfavoriten.
- Kochbuch mit Suche, Kategorien, Lieblingsrezepten, Fotos, Zutaten, Schritten, Notizen und Portionsskalierung.
- Wochenplan mit Wochenwechsel, Portionen je Tag, Zufallsauswahl ohne Wiederholungen und aggregierter Einkaufsliste.
- Rezeptumzug aus der bisherigen Firebase-App oder einer JSON-Sicherung. Bilder, Zutaten, Portionen, Zubereitung, Notizen und Favoriten werden übernommen. Vorschau, Original-Sicherung, Dublettenerkennung und Fehlerbericht sind enthalten.
- Private Rezeptbilder in Supabase Storage; lokal zwischengespeicherte Bilder für Offline-Zugriff.
- Installierbare PWA mit lokalem App-Cache, Updates auf Nutzerwunsch, Offline-Anzeige und dauerhafter Warteschlange für Änderungen.
- Eine ausdrücklich als lokal gekennzeichnete Probierküche mit Beispieldaten, unabhängig vom echten Haushalt.

## Lokal starten

Node.js 24 LTS und npm verwenden.

```sh
npm ci
npm run dev
```

Standardadresse: `http://localhost:5173/MampfZettel/`. Die öffentliche Client-Konfiguration des vorgesehenen Projekts ist in `src/lib/project.json` enthalten. Für andere Projekte können URL und Publishable Key über `.env.local` überschrieben werden; dafür dient `.env.example` als Vorlage. Die lokale Probierküche bleibt unabhängig vom echten Haushalt. Dort werden keine gemeinsamen Haushalte oder Cloud-Synchronisation vorgetäuscht.

```sh
npm test
npm run typecheck
npm run build
npm run preview
```

## Supabase einrichten

Zielprojekt: `vtmbpwtxlgujmmskzjxd`, URL `https://vtmbpwtxlgujmmskzjxd.supabase.co`.

1. Im neuen, leeren Projekt die Migration `supabase/migrations/20261222161053_initial_kitchen.sql` ausführen. Alternativ die Supabase CLI verknüpfen und ihre Migrationsbefehle verwenden. Nicht blind auf ein bereits belegtes Projekt anwenden.
2. Der vom Eigentümer bereitgestellte **Publishable Key** ist bereits als öffentliche Client-Konfiguration eingebunden. Für einen Projektwechsel können URL und Key in `.env.local` überschrieben werden. Ein Publishable Key ist für Browser bestimmt. Niemals einen Secret Key, `service_role`-Schlüssel oder ein Datenbankpasswort in `VITE_*` schreiben.
3. Unter Authentication → URL Configuration die lokale Adresse und die spätere Hostingadresse als erlaubte Redirect-URLs eintragen. Für GitHub Pages ist das `https://ricfritzsche89.github.io/MampfZettel/`. Die Site URL auf die spätere Hostingadresse setzen.
4. E-Mail/Passwort aktivieren; E-Mail-Bestätigung beibehalten. Für Google zusätzlich den Provider mit den dafür vorgesehenen Google-OAuth-Daten einrichten und `VITE_GOOGLE_AUTH_ENABLED=true` setzen. Ohne eingerichteten Provider bleibt die Google-Schaltfläche ausgeblendet. Die Google-Anmeldung am alten Firebase-Konto für den Rezeptumzug funktioniert unabhängig davon.
5. Zwei echte Konten in einem Haushalt testen, bevor die bisherige App abgelöst wird.

## Architektur und Schutz der Daten

Vier Tabellen: `households`, `household_members`, `household_snapshots` und `kitchen_operations`. Sämtliche Tabellen besitzen Row Level Security. Rollen und Mitgliedschaften liegen in der Datenbank; editierbare Benutzer-Metadaten entscheiden nie über Zugriff.

Die Haushaltsdaten werden für die zunächst kleine Familien-App als versionierter JSON-Snapshot gespeichert. Vor jedem Schreiben wird die Version in einer PostgreSQL-Transaktion geprüft. Bei Konflikten wird die lokale Aktion auf den aktuellen Stand angewendet und erneut versucht. Operation-IDs verhindern Doppelbuchungen nach einem unklaren Netzwerkabbruch. Ein Haushaltssnapshot darf höchstens 10 MB an Metadaten enthalten; Bilder liegen separat im privaten Storage. Für sehr große Kochbücher lässt sich das Modell später in einzelne Entitätstabellen aufteilen.

IndexedDB speichert den bestätigten Stand, ausstehende Aktionen und geladene Bilder. Web Locks koordinieren mehrere Tabs desselben Browsers. Supabase Realtime signalisiert neue Snapshot-Versionen. Beim Bearbeiten desselben Rezepts entscheidet die zuletzt bestätigte Rezeptänderung; unabhängige Aktionen werden neu auf den aktuellen Zustand angewendet.

Privilegierte Funktionen für Haushaltsanlage, Beitritt und Verlassen liegen im nicht exponierten Schema `private`, verwenden einen festen Suchpfad und prüfen `auth.uid()`. Öffentliche Wrapper laufen mit aufrufenden Rechten. Bilder dürfen nur Mitglieder des jeweiligen Haushalts lesen oder schreiben.

Als letzte Person kann man einen Haushalt nicht verlassen. So werden die letzten gemeinsamen Rezepte nicht versehentlich gelöscht. Der Einladungscode ist nur für Mitglieder sichtbar und sollte persönlich geteilt werden.

## Vorhandene Rezepte und Bilder übertragen

1. In MampfZettel anmelden und einen echten Haushalt gründen oder beitreten.
2. Unter **Unser Haushalt → Bisherige Rezepte übernehmen** mit dem Konto der alten ShopList-App anmelden.
3. Die gefundenen Rezepte prüfen und zuerst die Original-Sicherung herunterladen.
4. Den Import in den angezeigten Zielhaushalt starten. Jedes vorhandene JPEG-, PNG- oder WebP-Bild bis 5 MB wird unverändert in den privaten Bildspeicher kopiert. Erst danach wird das zugehörige Rezept bestätigt gespeichert. Neue Fotos aus dem Rezepteditor werden dagegen für den Alltag verkleinert und als JPEG gespeichert.
5. Ergebnisliste prüfen. Fehlgeschlagene Rezepte können erneut versucht werden. Gleiche Quelldokument-IDs werden nicht mehrfach importiert.
6. Rezeptanzahl, Bilder, Notizen und Mengen mit der bisherigen App vergleichen. Die alte App weiterhin erhalten, bis alles bestätigt ist.

Die Firebase-Konfiguration in `src/lib/legacy-config.json` stammt aus dem bereits öffentlich ausgelieferten ShopList-Client und enthält ausschließlich öffentliche Client-Konfiguration. Der Import nutzt eine benannte, nur im Speicher angemeldete Firebase-App und liest ausschließlich `users/{uid}` und `households/{householdId}/recipes`. Er schreibt oder löscht keine alten Firestore-Dokumente. Zugriff gibt es erst nach regulärer Anmeldung. Die bisherige Haushalts-ID kann bei Bedarf ausdrücklich angegeben werden.

Ein Import wurde erst dann tatsächlich durchgeführt, wenn die App eine erfolgreiche Übernahme in einen echten Supabase-Haushalt meldet. Beispieldaten und lokale Tests sind kein Nachweis einer Produktivmigration.

## Hosting und Veröffentlichung

`npm run build` erzeugt `dist/` einschließlich Manifest und Service Worker. Der Standard-Basispfad ist `/MampfZettel/`; bei anderem Hosting `VITE_BASE_PATH` anpassen.

Der GitHub-Actions-Workflow `checks.yml` prüft Tests und Build. `deploy.yml` lässt sich ausschließlich manuell starten, führt dieselben Prüfungen aus und veröffentlicht anschließend über GitHub Pages. Dafür Pages auf **GitHub Actions** stellen. Die vorhandene öffentliche Projektkonfiguration wird automatisch verwendet. Optional können die Repository-Variablen `VITE_SUPABASE_URL` und `VITE_SUPABASE_PUBLISHABLE_KEY` sie überschreiben. Diese Variablen werden in das öffentliche Browser-Bundle eingebaut und dürfen daher nur die öffentliche URL und den Publishable Key enthalten.

## Prüfumfang und offene Einrichtung

Automatisierte Tests prüfen Mengenaggregation, Portionsskalierung, Umzugsfelder, Dubletten und Jahreswechsel sowie die tatsächliche SQL-Migration gegen einen lokalen PostgreSQL-Kern (PGlite): Haushaltstrennung, Beitritt, Rollenrechte, atomare Versionsprüfung, Idempotenz, privater Bildzugriff und Verwaltungsübergabe.

Die lokale SQL-Prüfung ersetzt keinen abschließenden Test von Supabase Auth, Realtime und Storage im Zielprojekt. Dazu sind die Projektfreigabe, der öffentliche Key und regulär angemeldete Testkonten erforderlich. Neue Bilder benötigen Internet. Nur bereits geladene Bilder stehen offline bereit. Die App ist für aktuelle Browser mit IndexedDB, Web Locks und Service-Worker-Unterstützung gebaut.

Rezeptbilder werden bei Ersetzung und Rezeptlöschung derzeit nicht automatisch aus dem Storage entfernt, damit keine parallel verwendeten Bilder verloren gehen. Unreferenzierte Bilder können dadurch Speicher belegen; eine spätere Verwaltung muss sie anhand des bestätigten Datenstands und ohne laufende Offline-Aktionen gezielt bereinigen.
