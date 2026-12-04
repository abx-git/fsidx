import { loadForeignBoardIntoEditor, setWorkingFilePersistPaused } from "@/lib/working-file";

export type EmbedBoardLoadOptions = {
  editable?: boolean;
};

export function loadEmbedBoardFromText(json: string, _opts?: EmbedBoardLoadOptions): boolean {
  setWorkingFilePersistPaused(true);
  return loadForeignBoardIntoEditor(json, { reason: "embed" });
}