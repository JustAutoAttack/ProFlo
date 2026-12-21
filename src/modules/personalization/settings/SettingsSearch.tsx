import { Search, X } from "lucide-react";
import { useSettingsPage } from "./pageStore";

/** The Settings search box. It lives in the app header while Settings is open. */
export default function SettingsSearch() {
  const query = useSettingsPage((state) => state.query);
  const setQuery = useSettingsPage((state) => state.setQuery);

  return (
    <div className="relative mr-2 w-56">
      <Search
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2"
      />
      <input
        type="text"
        role="searchbox"
        aria-label="Search settings"
        placeholder="Search settings"
        value={query}
        className="bg-background focus:ring-ring h-8 w-full rounded border pr-7 pl-7 text-sm outline-none focus:ring-1"
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          if (query) {
            event.stopPropagation();
            setQuery("");
          } else {
            event.currentTarget.blur();
          }
        }}
      />
      {query && (
        <button
          type="button"
          aria-label="Clear search"
          className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1.5 flex size-5 -translate-y-1/2 items-center justify-center rounded"
          onClick={() => setQuery("")}
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
