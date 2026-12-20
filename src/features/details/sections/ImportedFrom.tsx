import { useState } from "react";
import { Copy, FolderOpen } from "lucide-react";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/Label";

const isUrl = (text: string) => /^[a-z][a-z0-9+.-]*:\/\//i.test(text);

/**
 * Where an image was imported from. It is only a record: the picture itself was copied into
 * ProFlo, so moving, renaming, editing or deleting the original changes nothing here.
 */
export function ImportedFrom({ path }: { path: string }) {
  const [note, setNote] = useState<string | null>(null);
  const url = isUrl(path);

  function flash(message: string) {
    setNote(message);
    window.setTimeout(() => setNote(null), 2200);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(path);
      flash("Copied");
    } catch {
      flash("Couldn’t copy");
    }
  }

  async function reveal() {
    try {
      await revealItemInDir(path);
    } catch {
      flash("Couldn’t open it. The file may have moved.");
    }
  }

  return (
    <div className="mt-3">
      <Label>{url ? "Source address" : "Imported from"}</Label>
      <p className="mb-1.5 text-sm break-all select-text">{path}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void copy()}
        >
          <Copy className="size-3.5" />
          Copy path
        </Button>
        {!url && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void reveal()}
          >
            <FolderOpen className="size-3.5" />
            Show in folder
          </Button>
        )}
        {note && <span className="text-muted-foreground text-xs">{note}</span>}
      </div>
      <p className="text-muted-foreground mt-1.5 text-[11px]">
        The picture is stored inside ProFlo. Moving or deleting the original
        changes nothing here.
      </p>
    </div>
  );
}
