# LocalDir Index

A **browser-only** single-page app that indexes every file in a folder you choose, builds a **JSON metadata manifest**, and lets you **navigate and search** that structure—similar to how collection tools like Airbase organize data, but entirely on the client with **no backend, no Firebase, and no database**.

## What it does

1. You pick a directory (File System Access API or legacy `webkitdirectory` input).
2. The app walks all files and folders and builds:
   - **`tree`**: nested hierarchy for browsing (folders first, sorted by name).
   - **`entries`**: flat list with `searchText` for client-side search.
   - **`stats`**: file count, folder count, total bytes, max depth.
3. You browse via tree + breadcrumbs, search across paths and names, inspect per-node metadata, and **export/import** the full manifest as JSON.
4. **Double-click `.md` files**: **Vorschau**, **Bearbeiten** (WYSIWYG mit Toolbar) oder **Quelltext** (Roh-Markdown mit Toolbar); Doppelklick in der Vorschau → Bearbeiten. **Folien** über die Schaltfläche neben PDF (Trenner: Zeile mit nur `---`). Autosave when the folder is writable.
5. **Rechtsklick auf eine Datei** → **„Öffnen mit“**: je nach Typ u. a. Markdown, Bild, PDF, Audio/Video, JSON/Text, **Tabellen (ODS/XLS/XLSX)**, **OpenDocument (ODT/ODP)**, Datei-Info. Doppelklick öffnet den Standard-Viewer. ODS/Excel: Tabellen-Vorschau (SheetJS); ODT/ODP: vereinfachte Text-/Folienvorschau (kein LibreOffice-Layout). `.odb` nur Hinweis. Ab **ca. 5 MiB** fragt fsidx vor Tabellen/PDF/Bild/Video & Co., ob die Vorschau geladen werden soll (Index-Größe). **Markdown** wie oben; Bilder: `![](bild.png)` und `![[bild.png]]` im **gleichen Ordner** wie die `.md` bzw. `.tsk.json`.
6. **Metadaten-JSON** weiterhin im Kontextmenü: Sidecar `datei.json` mit Schema-Editor (`file-metadata.v1`).
7. **Aufgaben als Dateien** (`*.tsk.json`, Format `et2-tasks-v1`): beliebig viele Dateien pro Ordner, **ohne** `.et2/`. Links Baum, Mitte Dateiliste, rechts ET2-ähnliche Aufgabenliste + Detailfelder. Legacy `.et2/` bleibt lesbar.

Nothing is uploaded. File contents stay on disk until opened; the workspace index is stored in `.fsidx/` plus a small IndexedDB session cache.

### Große Ordner

Der Index liegt **nicht** als komplette Liste im Browser. Quelle der Wahrheit ist `{Ordner}/.fsidx/` auf der Platte (Dir-Shards, Suchindex, Journal). IndexedDB hält nur Session-Cache (Root-Handle, Generation, UI-Pfad).

- Beim **ersten Öffnen** erscheint die Oberfläche nach der **ersten Verzeichnisebene**; der Hintergrund-Walk schreibt **`.fsidx/`** (nicht ein wachsendes RAM-Array).
- **Kleine Ordner** (≤ 5000 Einträge): nach dem Walk wird der Index zusätzlich im Speicher gehalten (schnelle Suche). Persistenz bleibt `.fsidx/` + schlankes IndexedDB.
- **Große Ordner:** UI lädt nur den **aktuellen Ordner**, Vorfahren und aufgeklappte Baumzweige. Suche läuft gegen Search-Shards (Web Worker, max. 200 Treffer).
- Datei-Handles werden **nicht** während des Walks gecacht — Auflösung lazy vom Root-Handle.
- Nach Reload: `.fsidx/meta.json` + Dir-Shards, danach **inkrementelle Shard-Aktualisierung**.
- **`.fsidx/`** nicht mitindexieren. In Git typischerweise ignorieren:

```
.fsidx/
```

(Der Ordner darf committed werden, muss aber nicht.)

- **Chrome / Edge** (File System Access API, Schreibrecht) sind nötig für den plattenbasierten Index. Der Legacy-Picker (`webkitdirectory`) lädt `File`-Objekte in den RAM und ist auf **5000 Dateien** begrenzt.
- Fehlt Schreibrecht für `.fsidx/`: Index bleibt flüchtig; Banner in der Kopfzeile.
- Aufgaben-Badges kommen aus `.fsidx/et2-counts.json`.
- Lange Dateilisten sind virtualisiert; der Baum lädt Kinder beim Aufklappen.

Nothing is uploaded; file **contents** stay on disk until you open a file. Index metadata lives in `.fsidx/` (and a small browser cache).

## ET2 on disk

Pro Ordner (parallel zu normalen Dateien und `README.md`):

```text
projekt/phase/
  README.md
  Sprint.tsk.json        # et2-tasks-v1 — mehrere Dateien pro Ordner möglich
  Backlog.tsk.json
```

- Schema: [`et2-tasks.v1.schema.json`](public/schemas/et2-tasks.v1.schema.json) (Inhalt von `*.tsk.json`)
- Mapping Monolith → Dateien: [`docs/et2-mapping.md`](docs/et2-mapping.md)

### Web-Link (`*.link.json`)

- Format `fsidx-link-v1`: `title`, `url`, optional `note` — Schema [`fsidx-link.v1.schema.json`](public/schemas/fsidx-link.v1.schema.json)
- Anlegen: **Anlegen → Web-Link**; Bearbeitung in der Seitenleiste; Doppelklick oder **Vorschau** zeigt die Zielseite in einem eingebetteten Browser (iframe). Viele Sites blockieren Einbettung → **Im Tab öffnen**.
- Im Datei-Modus sind `.et2/`-Pfade standardmäßig ausgeblendet („**.et2 anzeigen**“ im Header).

### draw.io (`*.drawio`)

- Anlegen: **Anlegen → draw.io**; der eingebettete **Editor** (diagrams.net) öffnet rechts in der Detailansicht. Änderungen werden automatisch in die Datei geschrieben (Netzwerk nötig).
- **Panel verbreitern** (bis ca. 92 % der Fensterbreite) und **Vollbild** über die ganze App (Esc oder „Vollbild aus“ beendet). **Vorschau** (Viewer/Markdown) nutzt den chromeless-Modus von diagrams.net **ohne** deren Toolbar; in der angehefteten Seitenleiste zusätzlich ohne fsidx-Vorschau-Kopf.
- Unterstützte Endungen: `.drawio`, `.dio`, `.drawio.xml`.

### ET2 Boards (`*.et2.json`)

- **[ET2](https://github.com/abx-git/ET2)** — hierarchisches Aufgaben-Board (`hierarchical-task-manager`), analog zu E2 eingebettet.
- Vorschau in fsidx nutzt **`Et2Embed`** (Iframe → `VITE_ET2_EMBED_ORIGIN`, Default `https://abx-git.github.io/ET2/embed/`). Host-Protokoll: `et2/embed-*`.
- **Bearbeiten:** „In ET2 bearbeiten…“ → `et2-edit.html` mit `hostJsonPushMode=session` und Autosave in die eine Datei.
- **Hinweis:** Die ET2-App braucht die `/embed/`-Route (Patch liegt unter `vendor/et2-embed-upstream/` für [abx-git/ET2](https://github.com/abx-git/ET2)).

### R-Base (Ordner-Typ & Datensatz-Metadaten)

- **[R-Base](https://github.com/abx-git/r-base)** — lokale Datensätze mit `meta.json`, WebDAV-Sync, Excel.
- **Ordner-Typ:** Liegt im indexierten Baum eine [`r-base.project.json`](https://github.com/abx-git/r-base/blob/main/src/lib/project-config.ts), gilt der übergeordnete Ordner als **R-Base-Workspace**. Navigierst du im Scope **genau auf diesen Stamm**, ersetzt fsidx die Dateiliste durch die **eingebettete R-Base-Oberfläche** (Iframe, Handle-Übergabe per Host-Protokoll v1). **Anlegen:** Toolbar „Anlegen“ → R-Base (Datenbank-Symbol) im gewünschten Scope — legt die Projektdatei und optional einen ersten Datensatz-Ordner mit `meta.json` an; in einem bestehenden Workspace dasselbe Symbol für weitere Datensätze.
- Technische Unterordner `_imports/`, `_exports/`, `deleted/` werden in der Dateiliste ausgeblendet; **Verschieben/Umbenennen innerhalb des R-Base-Workspaces** ist in fsidx gesperrt (Änderungen nur über R-Base im Embed oder die standalone App).
- Nach Änderungen in R-Base aktualisiert fsidx den Index **verzögert** (Scope-Aktualisierung).
- **Einzeldateien:** `meta.json` / `r-base.project.json` weiterhin **Vorschau** + **In R-Base öffnen…** (`rbase-open.html?path=…`).
- Env: `VITE_RBASE_EMBED_ORIGIN` (Default `https://abx-git.github.io/r-base`) — Basis-URL für `embed.html` (analog `VITE_E2_EMBED_ORIGIN`).

### fsmap (Lageplan)

- **[fsmap](https://github.com/abx-git/fsmap)** — serverloser Lageplan mit lokalen XYZ-Kacheln, GeoJSON und r-base-Kopplung per `locId`.
- **Erkennung:** Liegt `_map/map.config.json` oder `fsmap.config.json` im indexierten Baum, gilt der übergeordnete Ordner als **Karten-Workspace**. Im Scope **genau auf diesen Stamm** ersetzt fsidx die Dateiliste durch die **eingebettete fsmap-Oberfläche** (Iframe, Workspace-`FileSystemDirectoryHandle` per Host-Protokoll v1, Nachrichten `fsmap/host-*`). Hat derselbe Stamm auch R-Base, hat **fsmap Vorrang** vor der R-Base-Einbettung.
- **Anlegen:** Toolbar „Anlegen“ → **Lageplan** (Karten-Symbol) im gewünschten Scope — legt `_map/map.config.json`, leere Ebene `layers/objekte.geojson`, Ordner `tiles/` und (bei Simple) eine Pixel-Karte ohne Kacheln an; bei **EPSG3857** kannst du danach XYZ-Kacheln unter `_map/tiles/{z}/{x}/{y}.png` ablegen.
- Klicks auf Kartenobjekte können per `fsmap/open-loc` den Scope auf den Datensatz-Ordner setzen; Änderungen in fsmap/r-base lösen wie bei R-Base eine verzögerte Scope-Aktualisierung aus.
- Env: `VITE_FSMAP_EMBED_ORIGIN` (Default `https://abx-git.github.io/fsmap`) — Basis-URL für `embed.html`.

### Spickzettel (`*.spickzettel.json`)

- Lokale **Prozedur- und Befehlslisten** in einer JSON-Datei (Schema: [`spickzettel.v1.schema.json`](public/schemas/spickzettel.v1.schema.json), Format **fsidx-spickzettel-v1**).
- **Anlegen:** Toolbar „Anlegen“ → Spickzettel-Symbol (`StickyNote`). Dateiname z. B. `Git.spickzettel.json`; alternativ erkennt fsidx auch `spickzettel.json` im Ordner.
- **Öffnen:** Doppelklick oder Kontextmenü → **Spickzettel (Prozeduren & Befehle)**. Links **Katalogbaum** (Ordner/Listen), rechts **Listeneditor** mit Kommentaren und **Kopieren** per Klick.
- **Speichern:** Wie andere Dateien über den verbundenen Ordner (File System Access API); Autosave mit kurzer Verzögerung.
- **Plugin:** Built-in-Modul unter `src/plugins/spickzettel/`, registriert in `loadFsidxPlugins()` (siehe [`docs/plugins.md`](docs/plugins.md)). **Kein** eigenes npm-Paket oder Extra-Build.

### E2 Domänenmodell (`*.e2.json`)

- **[E2](https://github.com/abx-git/E2)** (Event Storming, DDD, BDD, …) — **nicht** dasselbe wie **ET2** (Aufgaben / `*.tsk.json`).
- Anlegen: **Anlegen → E2-Board** (leeres Board). In fsidx nur **Vorschau** (read-only-Embed unter E2 `/embed/`); **Bearbeiten** über **„In E2 bearbeiten…“** → **eigenes Browser-Tab** (`e2-edit.html?path=…`), darin volles E2 (`/host/`, ohne Embed-Einschränkungen). Der fsidx-Haupttab bleibt unabhängig weiter nutzbar.
- Pro Bearbeiten-Tab genau **eine** `.e2.json`; kontinuierliches Autosave in diese Datei. Mehrere Tabs = mehrere Boards parallel. Vorschau in fsidx lädt nach Speichern per Broadcast nach (read-only-Embed, `follow-parent`).
- **Notizen** auf dem Board werden im **E2-Embed** gerendert (`storm-element-card.tsx`). **Notiz (wie bisher)** = bisheriges Erscheinungsbild; **Entwurfs-Notiz** = gestrichelter Rahmen — Palette „Entwurfs-Notiz“ oder Auswahl in der Detail-Sidebar beim Bearbeiten (`metadata.noteVariant: draft`).
- Host-Protokoll v1 ab E2 **0.2.3**; Workspace-Handle muss im gleichen Browser wie fsidx vergeben sein (IndexedDB).
- Optional: `VITE_E2_EMBED_ORIGIN` (Default `https://abx-git.github.io/E2`) für eine andere E2-Instanz.

### Scope (Teilbaum)

Der **aktuelle Ordner** ist der Scope: Baum links zeigt nur diesen Teilbaum (z. B. bei `A` siehst du `A`, `B`, `C`; bei `B` nur `B` und darunter). Suche, Aufgabenliste und Dateiliste beziehen sich auf denselben Teilbaum. In der Kopfzeile filtert **Nur Aufgaben** die Suche auf ET2-Aufgabentitel. Am Ordner-Kontextmenü erzeugt **Aufgabenübersicht (Unterbaum)** eine lesende Gesamtliste aller Aufgaben im Unterbaum (Bearbeitung weiterhin in den jeweiligen `*.tsk.json`). Mit Schreibzugriff lassen sich **Dateien und Ordner aus der Mitte per Drag & Drop auf einen Ordner im linken Baum** verschieben (inkl. Unterbaum, Metadaten-Sidecar `.json` und Tresor-Marker; nicht in sich selbst oder in Unterordner). **Umbenennen:** Kontextmenü → „Datei umbenennen…“ bzw. „Ordner umbenennen…“ (Metadaten-`.json` folgt der Hauptdatei). Die **Scope-Leiste** oben in der Mitte springt zu übergeordneten Ordnern zurück; ein Klick auf einen Unterordner (Baum oder Liste) verengt den Scope.

**Lesezeichen:** Scope mit Stern in der Leiste unter der Scope-Zeile merken, Chips zum Springen, Kontextmenü für Dateien/Ordner — pro Workspace in `localStorage`.

**Ordnerbeschreibung (`README.md`):** Am Ordner im Kontextmenü anlegen/bearbeiten; auf die Datei `README.md` rechtsklicken → **Ordnerbeschreibung bearbeiten** (wie in der Detailspalte).

Mit **Schreibzugriff** legst du **Ordner**, **Markdown**, **draw.io**, **E2-Board**, **Spickzettel**, **Web-Link** und **`.tsk.json`** an (Toolbar „Anlegen“). Eine `.tsk.json` in der Mitte auswählen → rechts **Baumliste** (ein-/ausklappen, Unterkarte, Löschen) und **Karten-Details** wie in ET2: Titel, Beschreibung, Status, Tags, Fälligkeit, Link, Befehl, Aufwand. **Unteraufgaben** per `parentId` in derselben Datei.

**Kalender-Export:** Pro Aufgabe bzw. für die ganze `.tsk.json` → **In Google Kalender exportieren** (OAuth im Browser, Scope `calendar.events`) oder **ICS herunterladen** ohne Anmeldung. Optional beim Build: `VITE_GOOGLE_OAUTH_CLIENT_ID` (OAuth-Client „Web“ mit passender Origin, z. B. `http://127.0.0.1:3847` und die GitHub-Pages-URL).

### Verschlüsselter Tresor (Vault)

Ordner-Typ **Tresor** (Toolbar „Anlegen“ → Tresor): gleiche Krypto wie [x-be.de/vault](https://www.x-be.de/vault/) — **AES-GCM-256**, Datei- und Ordnernamen als Base64URL, PBKDF2 (250 000, Salt `encrypted-vault-v1-salt`).

- Marker: `.fsidx-vault.json` (`fsidx-vault-v1`) bleibt im Klartext im Tresor-Root; alle anderen Namen/Inhalte sind verschlüsselt.
- Ohne Entsperren siehst du nur den Ordner; mit Passwort oder 32-Byte-Schlüsseldatei werden Inhalte im Index angezeigt und Lesen/Schreiben entschlüsselt im RAM.
- Bestehende Vault-Ordner von x-be können übernommen werden: `.fsidx-vault.json` im Vault-Root anlegen (Schema: [`fsidx-vault.v1.schema.json`](public/schemas/fsidx-vault.v1.schema.json)).

## Sidecar-Metadaten (JSON Schema)

- Schema: [`public/schemas/file-metadata.v1.schema.json`](public/schemas/file-metadata.v1.schema.json) (auch live unter `/fsidx/schemas/...` auf GitHub Pages)
- Pflichtfelder: `version` (1), `target` (`path`, `name`)
- Erweiterbar: `extensions` (beliebige Objekte) und `additionalProperties` auf Root-Ebene
- Optional: `title`, `summary`, `tags`, `status`, `relations`

```json
{
  "$schema": "https://abx-git.github.io/fsidx/schemas/file-metadata.v1.schema.json",
  "version": 1,
  "target": { "path": "notes/idee.md", "name": "idee.md" },
  "title": "Projektidee",
  "tags": ["draft"],
  "extensions": { "my-plugin": { "priority": 2 } }
}
```

## JSON manifest shape

```json
{
  "version": 1,
  "indexedAt": "2026-11-22T12:00:00.000Z",
  "rootName": "my-project",
  "stats": { "files": 120, "directories": 18, "totalBytes": 5242880, "maxDepth": 6 },
  "tree": { "id": "…", "kind": "directory", "name": "my-project", "path": "", "depth": 0, "children": [] },
  "entries": [{ "id": "…", "kind": "file", "name": "README.md", "path": "README.md", "searchText": "…" }]
}
```

## Live demo (GitHub Pages)

**URL:** https://abx-git.github.io/fsidx/

**Einmalig – Pages freischalten (sonst bleibt die URL 404):**

1. Warten, bis der [Workflow „Deploy GitHub Pages“](https://github.com/abx-git/fsidx/actions/workflows/deploy-pages.yml) **grün** ist (legt den Branch `gh-pages` an).
2. [Settings → Pages](https://github.com/abx-git/fsidx/settings/pages) öffnen.
3. **Build and deployment** → **Source: Deploy from a branch**
4. **Branch: `gh-pages`** · Ordner: **`/ (root)`** → **Save**
5. Nach 1–2 Minuten ist https://abx-git.github.io/fsidx/ erreichbar.

*(Alternative Quelle „GitHub Actions“ funktioniert erst, wenn Pages im Repo bereits aktiviert ist – deshalb nutzen wir den `gh-pages`-Branch.)*

Repository: https://github.com/abx-git/fsidx

### Als App installieren (PWA)

fsidx ist eine **Progressive Web App**: Shell, Skripte und JSON-Schemas werden per Service Worker gecacht; Updates kommen automatisch nach einem erneuten Besuch bzw. Reload.

| Plattform | Installation |
|-----------|----------------|
| **Chrome / Edge (Desktop)** | Adressleiste → „App installieren“ bzw. Menü → **App installieren** |
| **Android (Chrome)** | Menü → **Zum Startbildschirm hinzufügen** |
| **iOS (Safari)** | Teilen → **Zum Home-Bildschirm** |

**Hinweis:** Der **Ordnerzugriff** (File System Access API) braucht weiterhin Netz bzw. eine erlaubte lokale HTTPS-Origin — offline kann die Oberfläche laden, aber kein neuer Workspace geöffnet werden. Bereits importierte Manifest-JSON bleiben im Speicher der Session nutzbar.

Nur **https://…/fsidx/** installieren (nicht den E2-Editor-Tab `e2-edit.html`). Nach einem fehlerhaften Shortcut einmal die alte App deinstallieren und neu von der Start-URL installieren.

Symbole nach Änderung am Favicon: `npm run pwa:icons`

## Run locally

```bash
npm install
npm run dev
```

Dev server: **http://127.0.0.1:3847**

```bash
npm run build
npm run preview
```

## Browser support

| Feature | Chrome / Edge | Firefox / Safari |
|--------|----------------|------------------|
| `showDirectoryPicker` | Yes | No — use “Legacy folder picker” |
| Search & navigation | Yes | Yes |
| Export / import JSON | Yes | Yes |

## Project layout

```
src/
  types/index.ts          # Manifest & node TypeScript types
  lib/
    directory-picker.ts   # FS Access API + webkit fallback
    build-manifest.ts     # Tree + entries builder, export helper
    search.ts             # Client-side search
    mime-hint.ts          # Extension → MIME hints
  hooks/useFileIndex.ts   # App state for indexing & navigation
  components/             # Header, tree, browser, MarkdownEditor, welcome
  hooks/useMarkdownDocument.ts
  lib/file-sources.ts     # In-memory file handles for reading .md content
  App.tsx
```

## Stack

- Vite + React + TypeScript
- Tailwind CSS v4
- lucide-react icons

No server, no cloud SDKs, no persistence layer.