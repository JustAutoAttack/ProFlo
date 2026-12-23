import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useConfirmStore } from "@/stores/ui/confirm";

/** The one confirmation modal. Nothing is focused on open (except the type-to-confirm field), so a stray Enter never confirms. */
export default function ConfirmDialog() {
  const request = useConfirmStore((state) => state.request);
  const close = useConfirmStore((state) => state.close);
  const cancel = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState("");

  const required = request?.requireText;
  const allowed = required === undefined || typed === required;

  function done() {
    setTyped("");
    close();
  }

  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && done()}>
      <DialogContent
        className="sm:max-w-sm"
        initialFocus={required !== undefined ? input : false}
      >
        <DialogHeader>
          <DialogTitle>{request?.title}</DialogTitle>
          <DialogDescription>{request?.description}</DialogDescription>
        </DialogHeader>
        {required !== undefined && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="confirm-text" className="text-xs">
              Type <span className="font-semibold">{required}</span> to confirm
            </label>
            <input
              id="confirm-text"
              ref={input}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="bg-background focus:ring-ring rounded border px-2 py-1.5 text-sm outline-none focus:ring-1"
            />
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button ref={cancel} type="button" variant="outline" onClick={done}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!allowed}
            variant={request?.destructive ? "destructive" : "default"}
            onClick={() => {
              const confirmed = request;
              done();
              confirmed?.onConfirm();
            }}
          >
            {request?.confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
