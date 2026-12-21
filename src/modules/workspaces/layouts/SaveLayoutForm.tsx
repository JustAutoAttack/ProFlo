import { Button } from "@/components/ui/button";
import { MAX_NAME } from "./layoutsStore";

interface SaveLayoutFormProps {
  name: string;
  onNameChange: (name: string) => void;
  /** The name matches a saved layout, so saving replaces it. */
  replaces: boolean;
  onSave: (name: string) => void;
}

/** The name field and Save button at the foot of the Layouts menu. */
export default function SaveLayoutForm({
  name,
  onNameChange,
  replaces,
  onSave,
}: SaveLayoutFormProps) {
  const clean = name.trim();
  return (
    <div className="flex items-center gap-1 p-1">
      <input
        value={name}
        maxLength={MAX_NAME}
        placeholder="Name for the current layout"
        aria-label="Layout name"
        className="bg-background focus:ring-ring h-7 min-w-0 flex-1 rounded border px-2 text-xs outline-none focus:ring-1"
        onChange={(event) => onNameChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && clean) onSave(clean);
        }}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-7 px-2 text-xs"
        disabled={!clean}
        onClick={() => onSave(clean)}
      >
        {replaces ? "Replace" : "Save"}
      </Button>
    </div>
  );
}
