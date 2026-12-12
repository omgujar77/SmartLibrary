import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookCheck,
  BookCopy,
  BookOpen,
  Building2,
  Eye,
  FolderTree,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Users,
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
  StatCard,
  StatusBadge,
} from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import useDebounce from "../../../hooks/useDebounce";
import dashboardService from "../../dashboard/services/dashboardService";
import bookService, { extractApiError } from "../services/bookService";
import {
  authorService,
  categoryService,
  publisherService,
} from "../services/metadataService";

const PAGE_SIZE = 10;

const ORDERING_OPTIONS = [
  { value: "title", label: "Title (A–Z)" },
  { value: "-title", label: "Title (Z–A)" },
  { value: "-created_at", label: "Newest First" },
  { value: "publication_year", label: "Year (Oldest)" },
  { value: "-publication_year", label: "Year (Newest)" },
];

const BooksListPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isStaff =
    user?.role === "SUPER_ADMIN" || user?.role === "LIBRARIAN";

  const [books, setBooks] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [authorFilter, setAuthorFilter] = useState("");
  const [publisherFilter, setPublisherFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [ordering, setOrdering] = useState("title");

  const [categories, setCategories] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [publishers, setPublishers] = useState([]);
  const [summaryStats, setSummaryStats] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const buildParams = useCallback(
    () => ({
      page,
      page_size: PAGE_SIZE,
      search: debouncedSearch || undefined,
      category: categoryFilter || undefined,
      author: authorFilter || undefined,
      publisher: publisherFilter || undefined,
      is_active: isStaff && activeFilter ? activeFilter : undefined,
      ordering: ordering || "title",
    }),
    [
      page,
      debouncedSearch,
      categoryFilter,
      authorFilter,
      publisherFilter,
      isStaff,
      activeFilter,
      ordering,
    ]
  );

  const fetchBooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await bookService.listBooks(buildParams());
      setBooks(res?.results || []);
      setCount(res?.count || 0);
    } catch (err) {
      setError(extractApiError(err, "Failed to load books."));
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    let active = true;
    bookService
      .listBooks(buildParams())
      .then((res) => {
        if (active) {
          setBooks(res?.results || []);
          setCount(res?.count || 0);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, "Failed to load books."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildParams]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      categoryService.list({ page_size: 100 }),
      authorService.list({ page_size: 100 }),
      publisherService.list({ page_size: 100 }),
      isStaff ? dashboardService.getLibrarianDashboard() : Promise.resolve(null),
    ]).then(([catRes, authRes, pubRes, dashRes]) => {
      if (!active) return;
      if (catRes.status === "fulfilled") {
        setCategories(catRes.value?.results || []);
      }
      if (authRes.status === "fulfilled") {
        setAuthors(authRes.value?.results || []);
      }
      if (pubRes.status === "fulfilled") {
        setPublishers(pubRes.value?.results || []);
      }
      if (dashRes.status === "fulfilled" && dashRes.value?.book_statistics) {
        setSummaryStats(dashRes.value.book_statistics);
      }
    });
    return () => {
      active = false;
    };
  }, [isStaff]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await bookService.deleteBook(deleteTarget.id);
      toast.success("Book deleted successfully.");
      setDeleteTarget(null);
      fetchBooks();
    } catch (err) {
      toast.error(extractApiError(err, "Cannot delete book."));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: "cover",
      header: "Book",
      render: (row) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          {row.cover_image ? (
            <img
              src={row.cover_image}
              alt={row.title}
              className="h-12 w-9 rounded-md object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="flex h-12 w-9 items-center justify-center rounded-md bg-slate-100 text-slate-400 shrink-0">
              <BookOpen className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => navigate(`/app/books/${row.id}`)}
              className="text-left font-medium text-slate-900 hover:text-indigo-600 line-clamp-1"
            >
              {row.title}
            </button>
            <p className="text-xs text-slate-500">
              {row.isbn ? `ISBN: ${row.isbn}` : "No ISBN"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "authors",
      header: "Authors",
      render: (row) =>
        (row.authors_details || []).map((a) => a.name).join(", ") || "—",
    },
    {
      key: "category",
      header: "Category",
      render: (row) => row.category_details?.name || "—",
    },
    {
      key: "publisher",
      header: "Publisher",
      render: (row) => row.publisher_details?.name || "—",
    },
    {
      key: "publication_year",
      header: "Year",
      render: (row) => row.publication_year || "—",
    },
    {
      key: "is_active",
      header: "Status",
      render: (row) => (
        <StatusBadge status={row.is_active ? "active" : "inactive"} />
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Book Management"
        description={
          isStaff
            ? "Manage library catalog, physical copies, covers, and metadata."
            : "Browse the library catalog and check physical copy availability."
        }
        actions={
          isStaff && (
            <>
              <Button
                variant="outline"
                size="sm"
                icon={FolderTree}
                onClick={() => navigate("/app/books/categories")}
              >
                Categories
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={Users}
                onClick={() => navigate("/app/books/authors")}
              >
                Authors
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={Building2}
                onClick={() => navigate("/app/books/publishers")}
              >
                Publishers
              </Button>
              <Button
                size="sm"
                icon={Plus}
                onClick={() => navigate("/app/books/new")}
              >
                Add Book
              </Button>
            </>
          )
        }
      />

      {isStaff && summaryStats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Books"
            value={summaryStats.total_books ?? 0}
            icon={BookOpen}
          />
          <StatCard
            title="Total Copies"
            value={summaryStats.total_copies ?? 0}
            icon={BookCopy}
          />
          <StatCard
            title="Available Copies"
            value={summaryStats.available_copies ?? 0}
            icon={BookCheck}
          />
          <StatCard
            title="Issued Copies"
            value={summaryStats.issued_copies ?? 0}
            icon={Layers}
            description={`Damaged / lost: ${summaryStats.damaged_and_lost_copies ?? 0}`}
          />
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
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
            placeholder="Search title, ISBN, author..."
            className="xl:col-span-2"
          />
          <Select
            placeholder="All Categories"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            options={categories.map((c) => ({
              value: String(c.id),
              label: c.name,
            }))}
          />
          <Select
            placeholder="All Authors"
            value={authorFilter}
            onChange={(e) => {
              setAuthorFilter(e.target.value);
              setPage(1);
            }}
            options={authors.map((a) => ({
              value: String(a.id),
              label: a.name,
            }))}
          />
          <Select
            placeholder="All Publishers"
            value={publisherFilter}
            onChange={(e) => {
              setPublisherFilter(e.target.value);
              setPage(1);
            }}
            options={publishers.map((p) => ({
              value: String(p.id),
              label: p.name,
            }))}
          />
          <Select
            value={ordering}
            onChange={(e) => {
              setOrdering(e.target.value);
              setPage(1);
            }}
            options={ORDERING_OPTIONS}
          />
        </div>

        {isStaff && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="w-full sm:w-48">
              <Select
                placeholder="All Statuses"
                value={activeFilter}
                onChange={(e) => {
                  setActiveFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: "true", label: "Active Only" },
                  { value: "false", label: "Inactive Only" },
                ]}
              />
            </div>
            <p className="text-xs text-slate-500">
              Showing {books.length} of {count} book(s)
            </p>
          </div>
        )}
      </div>

      <DataTable
        columns={columns}
        data={books}
        loading={loading}
        error={error}
        onRetry={fetchBooks}
        emptyTitle="No books found"
        emptyDescription="Try adjusting your search or filter criteria."
        actions={(row) => (
          <div className="inline-flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              icon={Eye}
              onClick={() => navigate(`/app/books/${row.id}`)}
            >
              View
            </Button>
            {isStaff && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={BookCopy}
                  onClick={() => navigate(`/app/books/${row.id}/copies`)}
                >
                  Copies
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Pencil}
                  onClick={() => navigate(`/app/books/${row.id}/edit`)}
                >
                  Edit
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
              </>
            )}
          </div>
        )}
      />

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Book"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? Books with existing copies or loans cannot be deleted.`}
        confirmText="Delete"
        loading={deleting}
      />
    </div>
  );
};

export default BooksListPage;
