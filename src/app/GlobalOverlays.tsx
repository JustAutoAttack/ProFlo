import ConfirmDialog from "@/components/ConfirmDialog";
import ImagePicker from "@/features/content/library/ImagePicker";
import ImportDialogs from "@/features/content/import/ImportDialogs";
import UrlImportDialog from "@/features/content/import/UrlImportDialog";
import Notices from "@/features/personalization/notices/Notices";
import BatchRenameDialog from "@/features/editing/batch-rename/BatchRenameDialog";
import ClipboardShortcuts from "@/features/editing/clipboard/ClipboardShortcuts";
import DeleteShortcut from "@/features/safety/trash/DeleteShortcut";
import TrashDialog from "@/features/safety/trash/TrashDialog";
import Hotkeys from "@/features/canvas/toolbar/Hotkeys";

/** Dialogs and keyboard listeners that live above every page. */
export default function GlobalOverlays() {
  return (
    <>
      <ImportDialogs />
      <UrlImportDialog />
      <ConfirmDialog />
      <ImagePicker />
      <DeleteShortcut />
      <ClipboardShortcuts />
      <Hotkeys />
      <BatchRenameDialog />
      <TrashDialog />
      <Notices />
    </>
  );
}
