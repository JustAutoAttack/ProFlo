import { useEffect, useRef, useState, type ComponentType } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFeedbackStore } from "@/stores/ui/feedbackDialog";
import { useUpdateStore } from "@/stores/workspace/updates";
import { useSettingsPage } from "./pageStore";
import AboutSection from "./sections/AboutSection";
import AppearanceSection from "./sections/AppearanceSection";
import DiagnosticsSection from "./sections/DiagnosticsSection";
import GeneralSection from "./sections/GeneralSection";
import LibrarySection from "./sections/LibrarySection";
import NoticesSection from "./sections/NoticesSection";
import ProfileSection from "./sections/ProfileSection";
import ShortcutsSection from "./sections/ShortcutsSection";
import TagManagerSection from "./sections/TagManagerSection";
import WorkspaceSection from "./sections/WorkspaceSection";
import type { SectionProps } from "./types";

const SECTIONS: {
  id: string;
  label: string;
  Component: ComponentType<SectionProps>;
}[] = [
  { id: "profile", label: "Profile", Component: ProfileSection },
  { id: "appearance", label: "Appearance", Component: AppearanceSection },
  { id: "notices", label: "Notices", Component: NoticesSection },
  { id: "general", label: "General", Component: GeneralSection },
  { id: "workspace", label: "Workspace", Component: WorkspaceSection },
  { id: "tags", label: "Tags", Component: TagManagerSection },
  { id: "library", label: "Library", Component: LibrarySection },
  { id: "shortcuts", label: "Shortcuts", Component: ShortcutsSection },
  { id: "diagnostics", label: "Diagnostics", Component: DiagnosticsSection },
  { id: "about", label: "About", Component: AboutSection },
];

/**
 * While the search box holds text, settings that do not match hide themselves (see
 * SettingRow), and a subsection, a section or its rail entry hides when none of its
 * settings is showing.
 */
const SEARCH_CSS = [
  `[data-no-results]{display:none}`,
  `[data-settings-page][data-searching="true"]:not(:has([data-setting]:not([hidden]))) [data-no-results]{display:block}`,
  `[data-settings-page][data-searching="true"] :is([data-settings-section],[data-subsection]):not(:has([data-setting]:not([hidden]))){display:none}`,
  ...SECTIONS.map(
    ({ id }) =>
      `[data-settings-page][data-searching="true"]:not(:has([data-settings-section="${id}"] [data-setting]:not([hidden]))) [data-rail="${id}"]{display:none}`,
  ),
].join("\n");

function updateText(status: string, version: string | null): string {
  switch (status) {
    case "checking":
      return "Checking…";
    case "upToDate":
      return "ProFlo is up to date.";
    case "available":
      return `Version ${version} is available.`;
    case "backingUp":
      return "Auto-saving first…";
    case "downloading":
      return "Downloading the update…";
    case "ready":
      return `Version ${version} is ready to install.`;
    case "error":
      return "The last update attempt did not work.";
    default:
      return "";
  }
}

function checkedText(at: number | null): string {
  if (at === null) return "Not checked yet.";
  const when = new Date(at);
  const today = when.toDateString() === new Date().toDateString();
  return `Last checked at ${
    today
      ? when.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : when.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
  }.`;
}

export default function SettingsPage({ version }: { version: string }) {
  const [active, setActive] = useState(SECTIONS[0].id);
  const page = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const query = useSettingsPage((state) => state.query);
  const searching = query.trim() !== "";
  const status = useUpdateStore((state) => state.status);
  const found = useUpdateStore((state) => state.version);
  const lastChecked = useUpdateStore((state) => state.lastChecked);
  const busy =
    status === "checking" || status === "backingUp" || status === "downloading";
  const pending = status === "available" || status === "ready";
  const statusText = updateText(status, found);
  const close = () => useSettingsPage.getState().setOpen(false);
  const section = useSettingsPage((state) => state.section);

  useEffect(() => {
    page.current?.focus();
  }, []);

  // Opened on a particular section, from elsewhere in the app
  useEffect(() => {
    if (!section) return;
    const frame = requestAnimationFrame(() => {
      const element = sectionRefs.current[section];
      if (element && element.offsetParent !== null) {
        setActive(section);
        scroller.current?.scrollTo({
          top: Math.max(0, element.offsetTop - 24),
        });
      }
      useSettingsPage.getState().setSection(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [section]);

  // A new search starts from the top
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [query]);

  function showing(id: string): HTMLElement | null {
    const element = sectionRefs.current[id];
    // A section the search has hidden has no layout
    return element && element.offsetParent !== null ? element : null;
  }

  function goTo(id: string) {
    const element = showing(id);
    if (!element) return;
    setActive(id);
    scroller.current?.scrollTo({ top: Math.max(0, element.offsetTop - 24) });
  }

  // The rail follows the section that is at the top of the scroll
  function onScroll() {
    const box = scroller.current;
    if (!box) return;
    const visible = SECTIONS.filter((item) => showing(item.id));
    if (visible.length === 0) return;
    let current = visible[0].id;
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 2) {
      current = visible[visible.length - 1].id;
    } else {
      for (const item of visible) {
        const element = showing(item.id);
        if (element && element.offsetTop - 80 <= box.scrollTop) {
          current = item.id;
        }
      }
    }
    setActive(current);
  }

  return (
    <div
      ref={page}
      tabIndex={-1}
      data-settings-page
      data-searching={searching ? "true" : "false"}
      className="bg-background absolute inset-0 z-[45] flex outline-none"
      onKeyDown={(event) => {
        // Dialogs opened from here live outside this element and handle their own keys
        if (!event.currentTarget.contains(event.target as Node)) return;
        // Keeps canvas shortcuts such as Delete from acting behind the page
        if (!(event.ctrlKey || event.metaKey)) event.stopPropagation();
        if (event.key === "Escape") close();
      }}
    >
      <style>{SEARCH_CSS}</style>
      <nav
        aria-label="Settings sections"
        className="flex w-52 shrink-0 flex-col gap-0.5 overflow-y-auto border-r p-3"
      >
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mb-2 shrink-0 justify-start"
          onClick={close}
        >
          <ArrowLeft className="size-3.5" />
          Back
        </Button>
        {SECTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            data-rail={item.id}
            aria-current={item.id === active ? "true" : undefined}
            onClick={() => goTo(item.id)}
            className={`flex h-8 shrink-0 items-center rounded-md px-3 text-left text-sm font-medium ${
              item.id === active
                ? "bg-secondary text-secondary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
        <div className="mt-auto flex shrink-0 flex-col gap-2 border-t pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => useFeedbackStore.getState().open()}
          >
            Send feedback
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() =>
              pending
                ? useUpdateStore.getState().openDialog()
                : void useUpdateStore.getState().check(true)
            }
          >
            {pending ? "View update" : "Check for updates"}
          </Button>
          {statusText && (
            <p aria-live="polite" className="text-muted-foreground text-xs">
              {statusText}
            </p>
          )}
          <p className="text-muted-foreground text-xs">
            {checkedText(lastChecked)}
          </p>
        </div>
      </nav>
      <div
        ref={scroller}
        data-settings-scroll
        onScroll={onScroll}
        className="min-w-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]"
      >
        <div className="relative mx-auto max-w-3xl p-8 pb-24">
          {SECTIONS.map((item) => (
            <section
              key={item.id}
              data-settings-section={item.id}
              ref={(element) => {
                sectionRefs.current[item.id] = element;
              }}
              className="mb-12 last:mb-0"
            >
              <h2 className="mb-5 border-b pb-2 text-lg font-semibold">
                {item.label}
              </h2>
              <item.Component version={version} />
            </section>
          ))}
          <p data-no-results className="text-muted-foreground text-sm">
            No settings match “{query.trim()}”.
          </p>
        </div>
      </div>
    </div>
  );
}
