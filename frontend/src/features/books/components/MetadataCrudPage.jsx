import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import {
  Button,
  ConfirmationDialog,
  DataTable,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Textarea,
} from "../../../components/common";
import useDebounce from "../../../hooks/useDebounce";
import { extractApiError } from "../services/bookService";

const PAGE_SIZE = 10;

const MetadataCrudPage = ({
  title,
  description,
  entityName,
  service,
  columns,
  fields,
  schema,
  defaultValues,
}) => {
  const [items, setItems] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues,
  });

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await service.list({
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
      });
      setItems(res?.results || []);
      setCount(res?.count || 0);
    } catch (err) {
      setError(extractApiError(err, `Failed to load ${title.toLowerCase()}.`));
    } finally {
      setLoading(false);
    }
  }, [service, page, debouncedSearch, title]);

  useEffect(() => {
    let active = true;
    service
      .list({
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
      })
      .then((res) => {
        if (active) {
          setItems(res?.results || []);
          setCount(res?.count || 0);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            extractApiError(err, `Failed to load ${title.toLowerCase()}.`)
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [service, page, debouncedSearch, title]);

  const openCreate = () => {
    setEditingItem(null);
    reset(defaultValues);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    const values = {};
    fields.forEach((f) => {
      values[f.name] = item[f.name] ?? "";
    });
    reset(values);
    setModalOpen(true);
  };

  const handleSave = async (values) => {
    setSubmitting(true);
    try {
      if (editingItem) {
        await service.update(editingItem.id, values);
        toast.success(`${entityName} updated successfully.`);
      } else {
        await service.create(values);
        toast.success(`${entityName} created successfully.`);
      }
      setModalOpen(false);
      fetchItems();
    } catch (err) {
      toast.error(extractApiError(err, `Failed to save ${entityName.toLowerCase()}.`));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await service.remove(deleteTarget.id);
      toast.success(`${entityName} deleted.`);
      setDeleteTarget(null);
      fetchItems();
    } catch (err) {
      toast.error(extractApiError(err, `Cannot delete ${entityName.toLowerCase()}.`));
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        breadcrumb={[
          { label: "Books", to: "/app/books" },
          { label: title },
        ]}
        actions={
          <Button icon={Plus} size="sm" onClick={openCreate}>
            Add {entityName}
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
          placeholder={`Search ${title.toLowerCase()}...`}
          className="w-full sm:max-w-sm"
        />
        <p className="text-xs text-slate-500">
          Total: <span className="font-semibold text-slate-800">{count}</span>
        </p>
      </div>

      <DataTable
        columns={columns}
        data={items}
        loading={loading}
        error={error}
        onRetry={fetchItems}
        emptyTitle={`No ${title.toLowerCase()} found`}
        emptyDescription={`Add your first ${entityName.toLowerCase()} to get started.`}
        actions={(row) => (
          <div className="inline-flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              icon={Pencil}
              onClick={() => openEdit(row)}
              aria-label={`Edit ${row.name}`}
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={Trash2}
              onClick={() => setDeleteTarget(row)}
              aria-label={`Delete ${row.name}`}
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

      <Modal
        isOpen={modalOpen}
        onClose={submitting ? undefined : () => setModalOpen(false)}
        title={editingItem ? `Edit ${entityName}` : `Add ${entityName}`}
        size="md"
      >
        <form onSubmit={handleSubmit(handleSave)} className="space-y-4">
          {fields.map((field) =>
            field.type === "textarea" ? (
              <Textarea
                key={field.name}
                label={field.label}
                required={field.required}
                placeholder={field.placeholder}
                error={errors[field.name]?.message}
                {...register(field.name)}
              />
            ) : (
              <Input
                key={field.name}
                label={field.label}
                type={field.type || "text"}
                required={field.required}
                placeholder={field.placeholder}
                error={errors[field.name]?.message}
                {...register(field.name)}
              />
            )
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editingItem ? "Save Changes" : `Create ${entityName}`}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={`Delete ${entityName}`}
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        confirmText="Delete"
        loading={deleting}
      />
    </div>
  );
};

export default MetadataCrudPage;
