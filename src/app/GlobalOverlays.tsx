import ConfirmDialog from "@/components/ConfirmDialog";
import ImagePicker from "@/features/images/ImagePicker";
import ImportDialogs from "@/features/import/ImportDialogs";
import UrlImportDialog from "@/features/import/UrlImportDialog";
import Notices from "@/features/personalization/notices/Notices";
import BatchRenameDialog from "@/features/organize/BatchRenameDialog";
import ClipboardShortcuts from "@/features/organize/ClipboardShortcuts";
import DeleteShortcut from "@/features/organize/DeleteShortcut";
import TrashDialog from "@/features/organize/TrashDialog";
import Hotkeys from "@/features/tools/Hotkeys";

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
