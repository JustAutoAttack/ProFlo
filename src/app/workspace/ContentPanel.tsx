import ContentBrowser from "@/modules/content/library/ContentBrowser";
import { ImportedFrom } from "@/modules/details/sections/ImportedFrom";

export default function ContentPanel() {
  return (
    <ContentBrowser
      details={(asset) =>
        asset.sourcePath && (
          <ImportedFrom
            key={asset.id}
            path={asset.sourcePath}
            live={asset.live}
            missing={asset.missing}
          />
        )
      }
    />
  );
}
