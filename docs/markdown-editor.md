# Markdown-Editor (fsidx)

## Stack

| Komponente | Rolle |
|-----------|--------|
| `MarkdownEditor` | `.md`-Dateien: **Vorschau**, **Geteilt** oder **Quelltext** |
| `MarkdownContent` | Gerenderte Vorschau (react-markdown); optional Inline-Blöcke |
| `MarkdownInlineBlockField` | Unsichtbare Eingabe-Textarea über gerenderter Block-Vorschau |
| `MarkdownInlineBlockPreview` | ReactMarkdown für einen einzelnen Block während der Inline-Bearbeitung |
| `MarkdownTextareaWithToolbar` | Rohes Markdown mit Menüzeile |
| `LivePreviewMarkdown` | Dünner Wrapper für ET2-Beschreibungsfelder |

## Modi

- **Vorschau** (`viewMode: view`): formatiertes Markdown; **Klick oder Doppelklick auf einen Block** startet Inline-Bearbeitung (sichtbar nur die gerenderte Ansicht; Markdown wird in einer transparenten Textarea gehalten, keine Toolbar). Erfordert **Schreibzugriff** (`FileSourceStore` mit Handles, nicht Legacy-Import). Diagramm-Fences bleiben gerendert.
- **Folien** (`viewMode: presentation`): Präsentationsmodus — eine Folie pro Abschnitt; **Folientrenner** ist eine eigene Zeile mit `---` (auch `***` / `___`). Rendering über dieselbe `MarkdownContent`-Pipeline. Folien nutzen die **volle verfügbare Breite**; lange Inhalte scrollen vertikal. Navigation: Pfeiltasten, Leertaste, **F** oder Vollbild-Button (echtes Browser-Vollbild über gesamten Bildschirm), Esc.
- **Geteilt** (`viewMode: split`): Quelltext links, Vorschau rechts; Doppelklick in der Vorschau setzt den Cursor im Quelltext.
- **Quelltext** (`viewMode: edit`): Monospace-Textarea mit Toolbar (nur wenn Schreibrecht).
- **PDF**: Toolbar-Button **PDF** (Dialog: Schriftgröße, Ränder) oder Rechtsklick → **Als PDF exportieren** — Klon der Live-Vorschau, A4 mit Seitenumbrüchen.

## Nextcloud Text vs. FSIDX

Nextcloud [Text](https://github.com/nextcloud/text) nutzt **Tiptap/ProseMirror**: eine durchgehend contenteditable-Oberfläche, gespeichert als Markdown. FSIDX hält **eine** Rendering-Pipeline (`MarkdownContent` / `ReactMarkdown`) und legt beim Bearbeiten eine transparente Textarea über `MarkdownInlineBlockPreview` – sichtbar ist immer die gerenderte Ansicht, gespeichert wird Markdown.

## Entfernt

- CodeMirror Live-Vorschau (Obsidian-Zeile-für-Zeile)
- `@mdxeditor/editor`, Block-Editor, MDX-Pipelines

## Regeln

Keine zweite Rendering-Pipeline: Vorschau nur über `MarkdownContent`, Bearbeiten nur über `MarkdownTextareaWithToolbar`.