import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useUrlImportStore } from "@/stores/ui/urlImport";

function UrlForm({ handler }: { handler: (urls: string) => void }) {
  const [text, setText] = useState("");
  const close = () => useUrlImportStore.getState().close();
  const urls = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const valid =
    urls.length > 0 &&
    urls.every((url) => /^(https?:\/\/|data:image\/)/i.test(url));

  function submit() {
    if (!valid) return;
    close();
    handler(urls.join("\n"));
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import images from URLs"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onPointerDown={close}
    >
      <div
        className="bg-popover text-popover-foreground w-[28rem] max-w-[90vw] rounded-lg border p-4 shadow-lg"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <h2 className="mb-1 text-sm font-semibold">Import images from URLs</h2>
        <p className="text-muted-foreground mb-3 text-xs">
          One address per line. Ctrl/Cmd+Enter imports.
        </p>
        <textarea
          autoFocus
          rows={5}
          value={text}
          placeholder="https://example.com/picture.jpg"
          className="bg-background mb-4 w-full rounded-md border px-2 py-1.5 text-sm outline-none focus:ring-2"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              submit();
            }
            if (event.key === "Escape") close();
          }}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={close}>
            Cancel
          </Button>
          <Button type="button" size="sm" disabled={!valid} onClick={submit}>
            Import
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function UrlImportDialog() {
  const handler = useUrlImportStore((state) => state.handler);
  if (!handler) return null;
  return <UrlForm handler={handler} />;
}
