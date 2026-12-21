import DefaultColorSettings from "./DefaultColorSettings";
import ThemeSettings from "./ThemeSettings";
import ThumbnailSettings from "../ThumbnailSettings";
import ViewSettings from "./ViewSettings";

export default function AppearanceSection() {
  return (
    <div className="flex flex-col gap-8">
      <ThemeSettings />
      <DefaultColorSettings />
      <ThumbnailSettings />
      <ViewSettings />
    </div>
  );
}
