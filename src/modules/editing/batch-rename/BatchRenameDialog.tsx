import { useState } from "react";
import { Switch } from "@/components/Switch";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useBatchRenameStore,
  type BatchRenameItem,
} from "@/stores/ui/batchRename";
import { useLibraryStore } from "@/stores/library/library";

const PREVIEW = 4;

function namesFor(base: string, count: number, numbered: boolean): string[] {
  const name = base.trim();
  return Array.from({ length: count }, (_, i) =>
    numbered ? `${name} ${i + 1}` : name,
  );
}

function Body({ items }: { items: BatchRenameItem[] }) {
  const [base, setBase] = useState("");
  const [numbered, setNumbered] = useState(true);
  const [busy, setBusy] = useState(false);

  const close = () => useBatchRenameStore.getState().close();
  const ready = base.trim().length > 0 && !busy;
  const preview = namesFor(base, items.length, numbered);

  async function confirm() {
    if (!ready) return;
    setBusy(true);
    const names = namesFor(base, items.length, numbered);
    await useLibraryStore
      .getState()
      .renameMany(
        items.map((item, i) => ({ object: item.object, title: names[i] })),
      );
    close();
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Rename {items.length} items</DialogTitle>
        <DialogDescription>
          This renames every selected item at once. You can undo it afterwards.
        </DialogDescription>
      </DialogHeader>

      <input
        autoFocus
        aria-label="New name"
        placeholder="New name"
        value={base}
        disabled={busy}
        className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
        onChange={(event) => setBase(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void confirm();
          }
        }}
      />

      <div className="flex items-center justify-between gap-6">
        <div className="min-w-0">
          <h4 className="text-sm font-medium">Add numbers</h4>
          <p className="text-muted-foreground mt-1 text-sm">
            Numbers the items in reading order: top to bottom, then left to
            right.
          </p>
        </div>
        <Switch
          checked={numbered}
          label="Add numbers"
          onCheckedChange={setNumbered}
        />
      </div>

      {base.trim() && (
        <ul className="text-muted-foreground space-y-0.5 text-sm">
          {preview.slice(0, PREVIEW).map((name, i) => (
            <li key={i} className="truncate">
              <span className="line-through opacity-60">{items[i].title}</span>
              {" → "}
              <span className="text-foreground">{name}</span>
            </li>
          ))}
          {items.length > PREVIEW && <li>and {items.length - PREVIEW} more</li>}
        </ul>
      )}

      <DialogFooter className="items-center sm:justify-between">
        <Button type="button" variant="ghost" onClick={close} disabled={busy}>
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!ready}
          onClick={() => void confirm()}
        >
          {busy ? "Renaming…" : `Rename ${items.length} items`}
        </Button>
      </DialogFooter>
    </>
  );
}

/** Asks for one name and applies it to every selected item, after a confirmation. */
export default function BatchRenameDialog() {
  const items = useBatchRenameStore((state) => state.items);

  return (
    <Dialog
      open={items !== null}
      onOpenChange={(open) => {
        if (!open) useBatchRenameStore.getState().close();
      }}
    >
      <DialogContent>{items && <Body items={items} />}</DialogContent>
    </Dialog>
  );
}
