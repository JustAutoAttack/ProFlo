import type { ReactNode } from "react";
import { settingProps } from "./matching";
import { useSettingsPage } from "./pageStore";

export default function SettingRow({
  title,
  description,
  keywords,
  children,
}: {
  title: string;
  description?: string;
  /** Extra words the Settings search should match. */
  keywords?: string;
  children: ReactNode;
}) {
  const query = useSettingsPage((state) => state.query);

  return (
    <div
      {...settingProps(query, title, description, keywords)}
      className="flex items-center justify-between gap-6 border-b py-4 first:pt-0 last:border-b-0"
    >
      <div className="min-w-0">
        <h4 className="text-sm font-medium">{title}</h4>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>

      <div className="shrink-0">{children}</div>
    </div>
  );
}
