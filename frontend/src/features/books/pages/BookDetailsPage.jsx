import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeftRight,
  BookCopy,
  BookOpen,
  Pencil,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Button,
  ConfirmationDialog,
  DataTable,
  ErrorState,
  LoadingSpinner,
  PageHeader,
  StatusBadge,
} from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import { formatDate } from "../../../utils/dateUtils";
import BookCoverManager from "../components/BookCoverManager";
import bookService, { extractApiError } from "../services/bookService";

const LANGUAGE_LABELS = {
  EN: "English",
  HI: "Hindi",
  MR: "Marathi",
  OT: "Other",
};

const BookDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isStaff =
    user?.role === "SUPER_ADMIN" || user?.role === "LIBRARIAN";

  const [book, setBook] = useState(null);
  const [copies, setCopies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadDetails = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      bookService.getBook(id),
      bookService.listCopies({ book: id, page_size: 50 }),
    ])
      .then(([bookData, copiesData]) => {
        setBook(bookData);
        setCopies(copiesData?.results || []);
      })
      .catch((err) => {
        setError(extractApiError(err, "Book not found or unavailable."));
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    let active = true;
    Promise.all([
      bookService.getBook(id),
      bookService.listCopies({ book: id, page_size: 50 }),
    ])
      .then(([bookData, copiesData]) => {
        if (!active) return;
        setBook(bookData);
        setCopies(copiesData?.results || []);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(extractApiError(err, "Book not found or unavailable."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleDeleteBook = async () => {
    setDeleting(true);
    try {
      await bookService.deleteBook(id);
      toast.success("Book deleted successfully.");
      navigate("/app/books");
    } catch (err) {
      toast.error(extractApiError(err, "Cannot delete book."));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullHeight label="Loading book details..." />;
  }

  if (error || !book) {
    return (
      <ErrorState
        title="Unable to load book"
        description={error || "The requested book could not be found."}
        onRetry={loadDetails}
      />
    );
  }

  const availableCount = copies.filter(
    (c) => c.status === "AVAILABLE" && c.is_active
  ).length;

  const copyColumns = [
    { key: "accession_number", header: "Accession #" },
    {
      key: "barcode",
      header: "Barcode",
      render: (row) => row.barcode || "—",
    },
    {
      key: "shelf_location",
      header: "Shelf",
      render: (row) => row.shelf_location || "—",
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "is_active",
      header: "Active",
      render: (row) => (
        <StatusBadge status={row.is_active ? "active" : "inactive"} />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={book.title}
        description={book.subtitle || "Book metadata and physical copies"}
        breadcrumb={[
          { label: "Books", to: "/app/books" },
          { label: book.title },
        ]}
        actions={
          isStaff && (
            <>
              {availableCount > 0 && (
                <Button
                  size="sm"
                  icon={ArrowLeftRight}
                  onClick={() => navigate("/app/circulation/issue")}
                >
                  Issue Copy
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                icon={BookCopy}
                onClick={() => navigate(`/app/books/${book.id}/copies`)}
              >
                Manage Copies
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={Pencil}
                onClick={() => navigate(`/app/books/${book.id}/edit`)}
              >
                Edit Book
              </Button>
              <Button
                variant="danger"
                size="sm"
                icon={Trash2}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                Delete
              </Button>
            </>
          )
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 flex items-center justify-center min-h-[280px]">
            {book.cover_image ? (
              <img
                src={book.cover_image}
                alt={book.title}
                className="max-h-80 w-auto rounded-xl object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-400">
                <BookOpen className="h-12 w-12" />
                <span className="text-xs">No cover image</span>
              </div>
            )}
          </div>

          {isStaff && (
            <BookCoverManager book={book} onBookUpdated={setBook} />
          )}
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Book Information
              </h2>
              <StatusBadge status={book.is_active ? "active" : "inactive"} />
            </div>

            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">ISBN</dt>
                <dd className="font-medium text-slate-900">
                  {book.isbn || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Category</dt>
                <dd className="font-medium text-slate-900">
                  {book.category_details?.name || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Authors</dt>
                <dd className="font-medium text-slate-900">
                  {(book.authors_details || [])
                    .map((a) => a.name)
                    .join(", ") || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Publisher</dt>
                <dd className="font-medium text-slate-900">
                  {book.publisher_details?.name || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Publication Year</dt>
                <dd className="font-medium text-slate-900">
                  {book.publication_year || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Language</dt>
                <dd className="font-medium text-slate-900">
                  {LANGUAGE_LABELS[book.language] || book.language}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Edition</dt>
                <dd className="font-medium text-slate-900">
                  {book.edition || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Pages</dt>
                <dd className="font-medium text-slate-900">
                  {book.pages || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Availability</dt>
                <dd className="font-medium text-slate-900">
                  {availableCount} available of {copies.length} shown
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Added On</dt>
                <dd className="font-medium text-slate-900">
                  {formatDate(book.created_at)}
                </dd>
              </div>
            </dl>

            {book.description && (
              <div className="border-t border-slate-100 pt-4">
                <h3 className="text-xs font-medium text-slate-500">
                  Description
                </h3>
                <p className="mt-1 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {book.description}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Physical Copies
              </h2>
              {isStaff && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/app/books/${book.id}/copies`)}
                >
                  Open Copy Manager
                </Button>
              )}
            </div>
            <DataTable
              columns={copyColumns}
              data={copies}
              emptyTitle="No physical copies"
              emptyDescription={
                isStaff
                  ? "Add physical copies from the Copy Manager."
                  : "No available copies are currently listed for this book."
              }
            />
          </div>
        </div>
      </div>

      <ConfirmationDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDeleteBook}
        title="Delete Book"
        message={`Are you sure you want to delete "${book.title}"?`}
        confirmText="Delete Book"
        loading={deleting}
      />
    </div>
  );
};

export default BookDetailsPage;
