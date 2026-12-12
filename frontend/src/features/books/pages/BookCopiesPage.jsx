import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Button,
  ConfirmationDialog,
  DataTable,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
} from "../../../components/common";
import useDebounce from "../../../hooks/useDebounce";
import { formatDate } from "../../../utils/dateUtils";
import CopyFormModal from "../components/CopyFormModal";
import CopyStatusModal from "../components/CopyStatusModal";
import bookService, { extractApiError } from "../services/bookService";

const PAGE_SIZE = 10;

const COPY_STATUS_OPTIONS = [
  { value: "AVAILABLE", label: "Available" },
  { value: "ISSUED", label: "Issued" },
  { value: "DAMAGED", label: "Damaged" },
  { value: "LOST", label: "Lost" },
  { value: "MAINTENANCE", label: "Under Maintenance" },
];

const BookCopiesPage = () => {
  const { id } = useParams();

  const [book, setBook] = useState(null);
  const [copies, setCopies] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCopy, setEditingCopy] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [statusCopy, setStatusCopy] = useState(null);
  const [activationTarget, setActivationTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchCopies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bookData, copiesData] = await Promise.all([
        bookService.getBook(id),
        bookService.listCopies({
          book: id,
          page,
          page_size: PAGE_SIZE,
          search: debouncedSearch || undefined,
          status: statusFilter || undefined,
        }),
      ]);
      setBook(bookData);
      setCopies(copiesData?.results || []);
      setCount(copiesData?.count || 0);
    } catch (err) {
      setError(extractApiError(err, "Failed to load physical copies."));
    } finally {
      setLoading(false);
    }
  }, [id, page, debouncedSearch, statusFilter]);

  useEffect(() => {
    let active = true;
    Promise.all([
      bookService.getBook(id),
      bookService.listCopies({
        book: id,
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
      }),
    ])
      .then(([bookData, copiesData]) => {
        if (!active) return;
        setBook(bookData);
        setCopies(copiesData?.results || []);
        setCount(copiesData?.count || 0);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(extractApiError(err, "Failed to load physical copies."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, page, debouncedSearch, statusFilter]);

  const handleSaveCopy = async (payload) => {
    setSubmitting(true);
    try {
      if (editingCopy) {
        await bookService.updateCopy(editingCopy.id, payload);
        toast.success("Physical copy updated.");
      } else {
        await bookService.createCopy(payload);
        toast.success("Physical copy added.");
      }
      setFormOpen(false);
      fetchCopies();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to save physical copy."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (newStatus) => {
    if (!statusCopy) return;
    setSubmitting(true);
    try {
      await bookService.updateCopyStatus(statusCopy.id, newStatus);
      toast.success("Copy status updated.");
      setStatusCopy(null);
      fetchCopies();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to update copy status."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActivation = async () => {
    if (!activationTarget) return;
    setSubmitting(true);
    try {
      await bookService.updateCopyActivation(
        activationTarget.id,
        !activationTarget.is_active
      );
      toast.success(
        activationTarget.is_active
          ? "Physical copy deactivated."
          : "Physical copy activated."
      );
      setActivationTarget(null);
      fetchCopies();
    } catch (err) {
      toast.error(extractApiError(err, "Cannot change copy activation."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCopy = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await bookService.deleteCopy(deleteTarget.id);
      toast.success("Physical copy deleted.");
      setDeleteTarget(null);
      fetchCopies();
    } catch (err) {
      toast.error(extractApiError(err, "Cannot delete physical copy."));
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { key: "accession_number", header: "Accession #" },
    {
      key: "barcode",
      header: "Barcode",
      render: (row) => row.barcode || "—",
    },
    {
      key: "shelf_location",
      header: "Shelf Location",
      render: (row) => row.shelf_location || "—",
    },
    {
      key: "purchase_date",
      header: "Purchase Date",
      render: (row) => formatDate(row.purchase_date),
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

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <PageHeader
        title={book ? `Copies — ${book.title}` : "Physical Copies"}
        description="Add, edit, update status, and activate or deactivate physical copies."
        breadcrumb={[
          { label: "Books", to: "/app/books" },
          ...(book ? [{ label: book.title, to: `/app/books/${id}` }] : []),
          { label: "Copies" },
        ]}
        actions={
          <Button
            size="sm"
            icon={Plus}
            onClick={() => {
              setEditingCopy(null);
              setFormOpen(true);
            }}
          >
            Add Copy
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
          <SearchInput
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            onClear={() => {
              setSearch("");
              setPage(1);
            }}
            placeholder="Search accession #, barcode, shelf..."
            className="w-full sm:max-w-xs"
          />
          <div className="w-full sm:w-48">
            <Select
              placeholder="All Statuses"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              options={COPY_STATUS_OPTIONS}
            />
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Total: <span className="font-semibold text-slate-800">{count}</span>
        </p>
      </div>

      <DataTable
        columns={columns}
        data={copies}
        loading={loading}
        error={error}
        onRetry={fetchCopies}
        emptyTitle="No physical copies found"
        emptyDescription="Add a physical copy for this book."
        actions={(row) => (
          <div className="inline-flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              icon={Pencil}
              onClick={() => {
                setEditingCopy(row);
                setFormOpen(true);
              }}
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={RefreshCw}
              disabled={row.status === "ISSUED"}
              onClick={() => setStatusCopy(row)}
            >
              Status
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={Power}
              disabled={row.status === "ISSUED"}
              onClick={() => setActivationTarget(row)}
            >
              {row.is_active ? "Deactivate" : "Activate"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={Trash2}
              onClick={() => setDeleteTarget(row)}
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              Delete
            </Button>
          </div>
        )}
      />

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />

      <CopyFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        bookId={id}
        initialCopy={editingCopy}
        onSubmit={handleSaveCopy}
        submitting={submitting}
      />

      <CopyStatusModal
        isOpen={Boolean(statusCopy)}
        onClose={() => setStatusCopy(null)}
        copy={statusCopy}
        onSubmit={handleStatusUpdate}
        submitting={submitting}
      />

      <ConfirmationDialog
        isOpen={Boolean(activationTarget)}
        onClose={() => setActivationTarget(null)}
        onConfirm={handleToggleActivation}
        title={
          activationTarget?.is_active ? "Deactivate Copy" : "Activate Copy"
        }
        message={`Are you sure you want to ${
          activationTarget?.is_active ? "deactivate" : "activate"
        } copy "${activationTarget?.accession_number}"?`}
        confirmText={activationTarget?.is_active ? "Deactivate" : "Activate"}
        variant={activationTarget?.is_active ? "danger" : "success"}
        loading={submitting}
      />

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteCopy}
        title="Delete Physical Copy"
        message={`Are you sure you want to delete copy "${deleteTarget?.accession_number}"?`}
        confirmText="Delete"
        loading={submitting}
      />
    </div>
  );
};

export default BookCopiesPage;
