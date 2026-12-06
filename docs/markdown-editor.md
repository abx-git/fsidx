# Markdown-Editor (fsidx)

## Stack

| Komponente | Rolle |
|-----------|--------|
| `MarkdownEditor` | `.md`-Dateien: **Vorschau**, **Geteilt** oder **Quelltext** |
| `MarkdownContent` | Gerenderte Vorschau (react-markdown); optional Inline-Blöcke |
| `MarkdownInlineBlockField` | (Legacy) Ghost-Textarea — nicht mehr in der Vorschau aktiv |
| `MarkdownTextareaWithToolbar` | Rohes Markdown mit Menüzeile |
| `LivePreviewMarkdown` | Dünner Wrapper für ET2-Beschreibungsfelder |

## Modi

- **Vorschau** (`viewMode: view`): formatiertes Markdown, **schreibgeschützt** (wie VS Code Preview). Mit Schreibzugriff: **Klick** markiert die Quellzeile, **Doppelklick** öffnet die **geteilte Ansicht** mit Cursor an der Stelle. Diagramm-Fences bleiben gerendert.
- **Folien** (`viewMode: presentation`): Präsentationsmodus — eine Folie pro Abschnitt; **Folientrenner** ist eine eigene Zeile mit `---` (auch `***` / `___`). Rendering über dieselbe `MarkdownContent`-Pipeline. Folien nutzen die **volle verfügbare Breite**; lange Inhalte scrollen vertikal. Navigation: Pfeiltasten, Leertaste, **F** oder Vollbild-Button (echtes Browser-Vollbild über gesamten Bildschirm), Esc.
- **Geteilt** (`viewMode: split`): Quelltext links (Toolbar), Vorschau rechts — Haupt-Bearbeitungsmodus. Doppelklick in der Vorschau springt im Quelltext zur gleichen Stelle; Vorschau aktualisiert sich debounced beim Tippen.
- **Quelltext** (`viewMode: edit`): Monospace-Textarea mit Toolbar (nur wenn Schreibrecht).
- **PDF**: Toolbar-Button **PDF** (Dialog: Schriftgröße, Ränder) oder Rechtsklick → **Als PDF exportieren** — Klon der Live-Vorschau, A4 mit Seitenumbrüchen.

## Modell (VS Code)

FSIDX trennt **Rendering** und **Bearbeitung** wie der VS-Code-Markdown-Editor: eine `MarkdownContent`-Pipeline für die Vorschau, `MarkdownTextareaWithToolbar` für den Quelltext. Kein Ghost-Overlay / contenteditable in der Vorschau — das vermeidet Doppel-Darstellung (z. B. `•` und `*` gleichzeitig) und Layout-Fehler.

## Entfernt

- CodeMirror Live-Vorschau (Obsidian-Zeile-für-Zeile)
- `@mdxeditor/editor`, Block-Editor, MDX-Pipelines

## Regeln

Keine zweite Rendering-Pipeline: Vorschau nur über `MarkdownContent`, Bearbeiten nur über `MarkdownTextareaWithToolbar`.