import { useState } from "react";
import { Clipboard, FolderOpen } from "lucide-react";
import { CONTENT_KINDS } from "@/components/contentKind";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/Label";

const isUrl = (text: string) => /^[a-z][a-z0-9+.-]*:\/\//i.test(text);

/**
 * Where an image comes from, and whether it is live (read from that file) or a clone (kept
 * inside ProFlo, where the path is only a record). Each has its own icon and words.
 */
export function ImportedFrom({
  path,
  live = false,
  missing = false,
}: {
  path: string;
  live?: boolean;
  missing?: boolean;
}) {
  const [note, setNote] = useState<string | null>(null);
  const url = isUrl(path);
  const kind = CONTENT_KINDS[live ? "live" : "clone"];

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
      <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
        <span
          className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-xs ${kind.badge}`}
        >
          <kind.Icon aria-hidden className="size-3" />
          {kind.label}
        </span>
        {missing && <span className="text-destructive">· Missing</span>}
      </p>
      <Label>{live ? "File" : url ? "Source address" : "Imported from"}</Label>
      <p className="mb-1.5 text-sm break-all select-text">{path}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void copy()}
        >
          <Clipboard className="size-3.5" />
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
        {missing
          ? "The file was moved, renamed or deleted. Put it back, or relink it in Content."
          : live
            ? "Updates when the file changes. Moving or deleting it breaks the connection."
            : "Stored inside ProFlo. Changing the original changes nothing here."}
      </p>
    </div>
  );
}
