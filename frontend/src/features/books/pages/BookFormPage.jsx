import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ErrorState,
  LoadingSpinner,
  PageHeader,
} from "../../../components/common";
import BookForm from "../components/BookForm";
import bookService, { extractApiError } from "../services/bookService";
import {
  authorService,
  categoryService,
  publisherService,
} from "../services/metadataService";

const BookFormPage = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [initialData, setInitialData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [publishers, setPublishers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      categoryService.list({ page_size: 100 }),
      authorService.list({ page_size: 100 }),
      publisherService.list({ page_size: 100 }),
      isEdit ? bookService.getBook(id) : Promise.resolve(null),
    ])
      .then(([catRes, authRes, pubRes, bookRes]) => {
        if (!active) return;
        setCategories(catRes?.results || []);
        setAuthors(authRes?.results || []);
        setPublishers(pubRes?.results || []);
        setInitialData(bookRes);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(extractApiError(err, "Failed to load book form data."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    try {
      if (isEdit) {
        await bookService.updateBook(id, payload);
        toast.success("Book updated successfully.");
        navigate(`/app/books/${id}`);
      } else {
        const created = await bookService.createBook(payload);
        toast.success("Book created successfully.");
        navigate(`/app/books/${created.id}`);
      }
    } catch (err) {
      toast.error(extractApiError(err, "Failed to save book."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? "Edit Book" : "Add New Book"}
        description={
          isEdit
            ? "Update book metadata and classification."
            : "Add a new book title to the library catalog."
        }
        breadcrumb={[
          { label: "Books", to: "/app/books" },
          ...(isEdit && initialData
            ? [{ label: initialData.title, to: `/app/books/${id}` }]
            : []),
          { label: isEdit ? "Edit" : "New Book" },
        ]}
      />

      {loading ? (
        <LoadingSpinner fullHeight label="Loading book details..." />
      ) : error ? (
        <ErrorState
          description={error}
          onRetry={() => navigate("/app/books")}
          retryLabel="Back to Books"
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <BookForm
            initialData={initialData}
            categories={categories}
            authors={authors}
            publishers={publishers}
            onSubmit={handleSubmit}
            onCancel={() =>
              navigate(isEdit ? `/app/books/${id}` : "/app/books")
            }
            submitting={submitting}
          />
        </div>
      )}
    </div>
  );
};

export default BookFormPage;
