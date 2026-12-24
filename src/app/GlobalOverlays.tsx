import ConfirmDialog from "@/components/ConfirmDialog";
import ImagePicker from "@/modules/content/library/ImagePicker";
import ImportDialogs from "@/modules/content/import/ImportDialogs";
import UrlImportDialog from "@/modules/content/import/UrlImportDialog";
import Notices from "@/modules/personalization/notices/Notices";
import BatchRenameDialog from "@/modules/editing/batch-rename/BatchRenameDialog";
import ClipboardShortcuts from "@/modules/editing/clipboard/ClipboardShortcuts";
import DeleteShortcut from "@/modules/safety/trash/DeleteShortcut";
import TrashDialog from "@/modules/safety/trash/TrashDialog";
import Hotkeys from "@/modules/canvas/toolbar/Hotkeys";
import FeedbackDialog from "@/modules/integrations/feedback/FeedbackDialog";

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
      <FeedbackDialog />
      <Notices />
    </>
  );
}
