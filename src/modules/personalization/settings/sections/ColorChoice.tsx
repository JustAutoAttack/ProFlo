import ColorCircle from "@/components/ColorCircle";
import { Button } from "@/components/ui/button";

/** A color circle with a Reset. An empty value means the built-in default. */
export default function ColorChoice({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (color: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <ColorCircle
        label={label}
        value={value || placeholder}
        onChange={onChange}
      />
      {value ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChange("")}
        >
          Reset
        </Button>
      ) : (
        <span className="text-muted-foreground text-xs">Default</span>
      )}
    </div>
  );
}
