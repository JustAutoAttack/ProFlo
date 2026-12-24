import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  listFeedbackAreas,
  previewFeedback,
  sendFeedback,
  type FeedbackArea,
  type FeedbackKind,
  type FeedbackReport,
} from "@/ipc/feedback";
import { useFeedbackStore } from "@/stores/ui/feedbackDialog";

const KINDS: { value: FeedbackKind; label: string }[] = [
  { value: "bug", label: "Bug" },
  { value: "improvement", label: "Improvement" },
  { value: "newFeature", label: "New feature" },
  { value: "idea", label: "Idea" },
];

const FIELD =
  "bg-background focus:ring-ring w-full rounded border px-2 py-1.5 text-sm outline-none focus:ring-1";

const EMPTY = {
  kind: "bug" as FeedbackKind,
  title: "",
  description: "",
  steps: "",
  areas: [] as string[],
  otherArea: "",
};

/** Write a report, check exactly what it says, then open it in the email app. */
export default function FeedbackDialog() {
  const isOpen = useFeedbackStore((state) => state.isOpen);
  const close = useFeedbackStore((state) => state.close);
  const title = useRef<HTMLInputElement>(null);
  const [fields, setFields] = useState(EMPTY);
  const [report, setReport] = useState<FeedbackReport | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [areas, setAreas] = useState<FeedbackArea[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    // Without the list the report can still be sent, just untagged
    listFeedbackAreas()
      .then(setAreas)
      .catch(() => setAreas([]));
  }, [isOpen]);

  const ready = fields.title.trim() !== "" && fields.description.trim() !== "";

  function change(patch: Partial<typeof EMPTY>) {
    setFields((current) => ({ ...current, ...patch }));
    setNote(null);
  }

  function toggleArea(id: string, ticked: boolean) {
    change({
      areas: ticked
        ? [...fields.areas, id]
        : fields.areas.filter((area) => area !== id),
    });
  }

  function dismiss() {
    // The typed text is kept, so closing by accident loses nothing
    setReport(null);
    setNote(null);
    close();
  }

  async function preview() {
    setBusy(true);
    setNote(null);
    try {
      setReport(await previewFeedback(fields));
    } catch (error) {
      setNote(String(error));
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string, done = "Copied"): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      setNote(done);
      return true;
    } catch {
      setNote("Couldn’t copy. Select the text and copy it yourself.");
      return false;
    }
  }

  async function send(current: FeedbackReport) {
    setBusy(true);
    try {
      // A long report does not fit in the email link, so it travels by clipboard
      if (!current.fits && !(await copy(current.text))) return;
      await sendFeedback();
      setNote(
        current.fits
          ? "Opened in your email app. Press send there."
          : "Report copied. Paste it into the email, then press send.",
      );
    } catch (error) {
      setNote(String(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && dismiss()}>
      <DialogContent
        className="max-h-[85vh] overflow-y-auto sm:max-w-lg"
        initialFocus={title}
      >
        <DialogHeader>
          <DialogTitle>Send feedback</DialogTitle>
          <DialogDescription>
            {report
              ? "Sending this shares everything below with the developer, along with your email address. Nothing is sent until you press send in your own email."
              : "Report a bug or suggest something. You can check the report before it leaves ProFlo."}
          </DialogDescription>
        </DialogHeader>

        {report ? (
          <>
            <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 text-xs">
              <dt className="text-muted-foreground">To</dt>
              <dd className="break-all select-text">{report.recipient}</dd>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void copy(report.recipient, "Address copied")}
              >
                Copy address
              </Button>
              <dt className="text-muted-foreground">Subject</dt>
              <dd className="break-words select-text">{report.subject}</dd>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void copy(report.subject, "Subject copied")}
              >
                Copy subject
              </Button>
            </dl>
            <pre className="bg-muted/50 max-h-72 overflow-auto rounded border p-2 text-xs break-words whitespace-pre-wrap select-text">
              {report.text}
            </pre>
            {!report.fits && (
              <p className="text-muted-foreground text-xs">
                This report is too long for an email link. It will be copied so
                you can paste it into the email.
              </p>
            )}
            <p className="text-muted-foreground text-xs">
              You can attach screenshots or recordings to your email if they
              help.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setReport(null);
                  setNote(null);
                }}
              >
                Edit
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void copy(report.text, "Report copied")}
              >
                Copy report
              </Button>
              <Button
                type="button"
                disabled={busy}
                onClick={() => void send(report)}
              >
                Open in email
              </Button>
            </div>
          </>
        ) : (
          <>
            <label className="flex flex-col gap-1.5 text-xs">
              Kind
              <select
                value={fields.kind}
                onChange={(event) =>
                  change({ kind: event.target.value as FeedbackKind })
                }
                className={FIELD}
              >
                {KINDS.map((kind) => (
                  <option key={kind.value} value={kind.value}>
                    {kind.label}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="m-0 min-w-0 border-0 p-0 text-xs">
              <legend className="mb-1.5">
                Which parts is it about? (optional)
              </legend>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                {areas.map((area) => (
                  <label key={area.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={fields.areas.includes(area.id)}
                      onChange={(event) =>
                        toggleArea(area.id, event.target.checked)
                      }
                    />
                    {area.label}
                  </label>
                ))}
              </div>
              {fields.areas.includes("other") && (
                <input
                  aria-label="What is the something else?"
                  placeholder="What is it about?"
                  value={fields.otherArea}
                  maxLength={80}
                  onChange={(event) =>
                    change({ otherArea: event.target.value })
                  }
                  className={`${FIELD} mt-2`}
                />
              )}
            </fieldset>
            <label className="flex flex-col gap-1.5 text-xs">
              Title
              <input
                ref={title}
                value={fields.title}
                maxLength={120}
                onChange={(event) => change({ title: event.target.value })}
                className={FIELD}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs">
              Description
              <textarea
                value={fields.description}
                maxLength={4000}
                rows={5}
                onChange={(event) =>
                  change({ description: event.target.value })
                }
                className={FIELD}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs">
              Steps or context (optional)
              <textarea
                value={fields.steps}
                maxLength={2000}
                rows={3}
                onChange={(event) => change({ steps: event.target.value })}
                className={FIELD}
              />
            </label>
            <p className="text-muted-foreground text-xs">
              Your report includes the app version, your system and recent
              errors. You can read all of it on the next step.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => change(EMPTY)}
              >
                Clear
              </Button>
              <Button type="button" variant="outline" onClick={dismiss}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={!ready || busy}
                onClick={() => void preview()}
              >
                Preview
              </Button>
            </div>
          </>
        )}
        <p role="status" className="text-muted-foreground text-xs">
          {note}
        </p>
      </DialogContent>
    </Dialog>
  );
}
