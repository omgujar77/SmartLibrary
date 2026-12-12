import { useState } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import toast from "react-hot-toast";
import {
  Button,
  ConfirmationDialog,
  FileUpload,
} from "../../../components/common";
import bookService, { extractApiError } from "../services/bookService";

const BookCoverManager = ({ book, onBookUpdated }) => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const hasCover = Boolean(book?.cover_image);

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    try {
      const result = hasCover
        ? await bookService.replaceBookCover(book.id, selectedFile)
        : await bookService.uploadBookCover(book.id, selectedFile);
      toast.success(result?.message || "Book cover updated.");
      setSelectedFile(null);
      onBookUpdated?.(result?.book);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to upload book cover."));
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteCover = async () => {
    setDeleting(true);
    try {
      const result = await bookService.deleteBookCover(book.id);
      toast.success(result?.message || "Book cover deleted.");
      setConfirmDeleteOpen(false);
      onBookUpdated?.(result?.book);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to delete book cover."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ImagePlus className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Cover Image Management
          </h3>
        </div>
        {hasCover && (
          <Button
            variant="ghost"
            size="sm"
            icon={Trash2}
            onClick={() => setConfirmDeleteOpen(true)}
            disabled={uploading || deleting}
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
          >
            Remove
          </Button>
        )}
      </div>

      <FileUpload
        accept="image/jpeg,image/png,image/webp"
        maxSizeBytes={5 * 1024 * 1024}
        value={selectedFile}
        onChange={setSelectedFile}
        uploading={uploading}
        disabled={deleting}
        helperText="JPEG, PNG, or WebP up to 5 MB"
      />

      {selectedFile && (
        <Button
          variant="primary"
          size="sm"
          icon={Upload}
          loading={uploading}
          onClick={handleUpload}
          fullWidth
        >
          {hasCover ? "Replace Cover Image" : "Upload Cover Image"}
        </Button>
      )}

      <ConfirmationDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDeleteCover}
        title="Delete Book Cover"
        message="Are you sure you want to remove this book's cover image?"
        confirmText="Delete Cover"
        loading={deleting}
      />
    </div>
  );
};

export default BookCoverManager;
