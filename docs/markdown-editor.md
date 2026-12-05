# Markdown-Editor (fsidx)

## Stack

| Komponente | Rolle |
|-----------|--------|
| `MarkdownEditor` | `.md`-Dateien: **Vorschau**, **Geteilt** oder **Quelltext** |
| `MarkdownContent` | Gerenderte Vorschau (react-markdown); optional Inline-Blöcke |
| `MarkdownInlineBlockField` | Unsichtbare Ghost-Textarea im Vorschau-Block |
| `MarkdownTextareaWithToolbar` | Rohes Markdown mit Menüzeile |
| `LivePreviewMarkdown` | Dünner Wrapper für ET2-Beschreibungsfelder |

## Modi

- **Vorschau** (`viewMode: view`): formatiertes Markdown; **Klick oder Doppelklick auf einen Block** startet Inline-Bearbeitung (Ghost-Textarea mit Markdown-Zeilen, keine Toolbar). Erfordert **Schreibzugriff** (`FileSourceStore` mit Handles, nicht Legacy-Import). Diagramm-Fences bleiben gerendert.
- **Geteilt** (`viewMode: split`): Quelltext links, Vorschau rechts; Doppelklick in der Vorschau setzt den Cursor im Quelltext.
- **Quelltext** (`viewMode: edit`): Monospace-Textarea mit Toolbar (nur wenn Schreibrecht).

## Nextcloud Text vs. FSIDX

Nextcloud [Text](https://github.com/nextcloud/text) nutzt **Tiptap/ProseMirror**: eine durchgehend contenteditable-Oberfläche, gespeichert als Markdown. FSIDX hält **eine** Rendering-Pipeline (`MarkdownContent`) und ersetzt beim Bearbeiten nur den aktiven Block durch eine transparente Textarea – visuell WYSIWYG, technisch weiterhin Markdown-Zeilen im Dokument.

## Entfernt

- CodeMirror Live-Vorschau (Obsidian-Zeile-für-Zeile)
- `@mdxeditor/editor`, Block-Editor, MDX-Pipelines

## Regeln

Keine zweite Rendering-Pipeline: Vorschau nur über `MarkdownContent`, Bearbeiten nur über `MarkdownTextareaWithToolbar`.