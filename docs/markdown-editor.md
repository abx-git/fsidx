# Markdown-Editor (fsidx)

## Stack

| Komponente | Rolle |
|-----------|--------|
| `MarkdownEditor` | `.md`-Dateien: **Vorschau**, **Geteilt** oder **Quelltext** |
| `MarkdownContent` | Gerenderte Vorschau (react-markdown) |
| `NoteMarkdownEditor` / MDXEditor | WYSIWYG und Markdown-Quelltext (Toolbar) |
| `LivePreviewMarkdown` | Dünner Wrapper für ET2-Beschreibungsfelder |

## Modi

- **Vorschau** (`viewMode: view`): formatiertes Markdown, **schreibgeschützt** (wie VS Code Preview). Mit Schreibzugriff: **Klick** markiert die Quellzeile, **Doppelklick** öffnet die **geteilte Ansicht** mit Cursor an der Stelle. Diagramm-Fences bleiben gerendert.
- **Folien** (`viewMode: presentation`): Präsentationsmodus — eine Folie pro Abschnitt; **Folientrenner** ist eine eigene Zeile mit `---` (auch `***` / `___`). Rendering über dieselbe `MarkdownContent`-Pipeline. Folien nutzen die **volle verfügbare Breite**; lange Inhalte scrollen vertikal. Navigation: Pfeiltasten, Leertaste, **F** oder Vollbild-Button (echtes Browser-Vollbild über gesamten Bildschirm), Esc.
- **Rich-Text** (`viewMode: rich`): MDXEditor WYSIWYG; Toolbar-Umschalter **Source** für Markdown-Quelltext.
- **PDF**: Toolbar-Button **PDF** (Dialog: Schriftgröße, Ränder) oder Rechtsklick → **Als PDF exportieren** — Klon der Live-Vorschau, A4 mit Seitenumbrüchen.

## Modell (VS Code)

Schreibbare `.md`-Dateien: Vorschau/Folien über `MarkdownContent`, Bearbeiten über `NoteMarkdownEditor` (MDXEditor). Keine Inline-Ghost-Bearbeitung in der Vorschau.

## Regeln

Keine zweite Rendering-Pipeline: Vorschau nur über `MarkdownContent`, Bearbeiten über MDXEditor (Rich + Source).