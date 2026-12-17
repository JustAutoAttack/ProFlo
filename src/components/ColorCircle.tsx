/** The one color picker: a circle. Every color choice in the app uses this. */
export default function ColorCircle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (color: string) => void;
}) {
  return (
    <input
      type="color"
      aria-label={label}
      title={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="focus-visible:ring-ring size-7 shrink-0 cursor-pointer appearance-none overflow-hidden rounded-full border bg-transparent p-0 outline-none focus-visible:ring-2 [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
    />
  );
}
