import { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Button,
  Checkbox,
  FormField,
  Input,
  Select,
  Textarea,
} from "../../../components/common";

const bookSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(255),
  subtitle: z.string().trim().max(255).optional().or(z.literal("")),
  isbn: z.string().trim().max(20).optional().or(z.literal("")),
  description: z.string().optional().or(z.literal("")),
  category_id: z.string().min(1, "Category is required."),
  author_ids: z
    .array(z.number())
    .min(1, "Select at least one author."),
  publisher_id: z.string().optional().or(z.literal("")),
  publication_year: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) =>
        val === "" ||
        (/^\d+$/.test(val) && Number(val) >= 1000 && Number(val) <= 2100),
      "Enter a valid 4-digit year."
    ),
  language: z.enum(["EN", "HI", "MR", "OT"]),
  edition: z.string().trim().max(50).optional().or(z.literal("")),
  pages: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => val === "" || (/^\d+$/.test(val) && Number(val) >= 1),
      "Pages must be a positive number."
    ),
  is_active: z.boolean(),
});

const LANGUAGE_OPTIONS = [
  { value: "EN", label: "English" },
  { value: "HI", label: "Hindi" },
  { value: "MR", label: "Marathi" },
  { value: "OT", label: "Other" },
];

const BookForm = ({
  initialData = null,
  categories = [],
  authors = [],
  publishers = [],
  onSubmit,
  onCancel,
  submitting = false,
}) => {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(bookSchema),
    defaultValues: {
      title: "",
      subtitle: "",
      isbn: "",
      description: "",
      category_id: "",
      author_ids: [],
      publisher_id: "",
      publication_year: "",
      language: "EN",
      edition: "",
      pages: "",
      is_active: true,
    },
  });

  useEffect(() => {
    if (initialData) {
      reset({
        title: initialData.title || "",
        subtitle: initialData.subtitle || "",
        isbn: initialData.isbn || "",
        description: initialData.description || "",
        category_id: initialData.category_details?.id
          ? String(initialData.category_details.id)
          : "",
        author_ids: Array.isArray(initialData.authors_details)
          ? initialData.authors_details.map((a) => a.id)
          : [],
        publisher_id: initialData.publisher_details?.id
          ? String(initialData.publisher_details.id)
          : "",
        publication_year: initialData.publication_year
          ? String(initialData.publication_year)
          : "",
        language: initialData.language || "EN",
        edition: initialData.edition || "",
        pages: initialData.pages ? String(initialData.pages) : "",
        is_active:
          typeof initialData.is_active === "boolean"
            ? initialData.is_active
            : true,
      });
    }
  }, [initialData, reset]);

  const handleFormSubmit = (values) => {
    const payload = {
      title: values.title,
      subtitle: values.subtitle || "",
      isbn: values.isbn ? values.isbn : null,
      description: values.description || "",
      category_id: Number(values.category_id),
      author_ids: values.author_ids,
      publisher_id: values.publisher_id ? Number(values.publisher_id) : null,
      publication_year: values.publication_year
        ? Number(values.publication_year)
        : null,
      language: values.language,
      edition: values.edition || "",
      pages: values.pages ? Number(values.pages) : null,
      is_active: values.is_active,
    };
    onSubmit(payload);
  };

  const categoryOptions = categories.map((c) => ({
    value: String(c.id),
    label: c.name,
  }));
  const publisherOptions = publishers.map((p) => ({
    value: String(p.id),
    label: p.name,
  }));

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Input
          label="Title"
          required
          placeholder="Enter book title"
          error={errors.title?.message}
          {...register("title")}
        />
        <Input
          label="Subtitle"
          placeholder="Optional subtitle"
          error={errors.subtitle?.message}
          {...register("subtitle")}
        />
        <Input
          label="ISBN"
          placeholder="e.g. 9780132350884"
          error={errors.isbn?.message}
          {...register("isbn")}
        />
        <Select
          label="Category"
          required
          placeholder="Select category"
          options={categoryOptions}
          error={errors.category_id?.message}
          {...register("category_id")}
        />
        <Select
          label="Publisher"
          placeholder="Select publisher (optional)"
          options={publisherOptions}
          error={errors.publisher_id?.message}
          {...register("publisher_id")}
        />
        <Select
          label="Language"
          required
          options={LANGUAGE_OPTIONS}
          error={errors.language?.message}
          {...register("language")}
        />
        <Input
          label="Publication Year"
          type="number"
          placeholder="e.g. 2024"
          error={errors.publication_year?.message}
          {...register("publication_year")}
        />
        <Input
          label="Edition"
          placeholder="e.g. 2nd Edition"
          error={errors.edition?.message}
          {...register("edition")}
        />
        <Input
          label="Pages"
          type="number"
          placeholder="e.g. 464"
          error={errors.pages?.message}
          {...register("pages")}
        />
      </div>

      <Controller
        name="author_ids"
        control={control}
        render={({ field }) => (
          <FormField
            label="Authors"
            required
            error={errors.author_ids?.message}
            helperText="Select one or more authors for this book."
          >
            <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-300 bg-white p-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {authors.length === 0 ? (
                <p className="text-xs text-slate-500">No authors available.</p>
              ) : (
                authors.map((author) => {
                  const checked = field.value.includes(author.id);
                  return (
                    <label
                      key={author.id}
                      className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const next = checked
                            ? field.value.filter((id) => id !== author.id)
                            : [...field.value, author.id];
                          field.onChange(next);
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500/30"
                      />
                      <span className="truncate">{author.name}</span>
                    </label>
                  );
                })
              )}
            </div>
          </FormField>
        )}
      />

      <Textarea
        label="Description"
        rows={4}
        placeholder="Brief synopsis or notes about the book..."
        error={errors.description?.message}
        {...register("description")}
      />

      <Controller
        name="is_active"
        control={control}
        render={({ field }) => (
          <Checkbox
            label="Active Book"
            description="Inactive books are hidden from student catalog searches and cannot be issued."
            checked={field.value}
            onChange={(e) => field.onChange(e.target.checked)}
          />
        )}
      />

      <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
        <Button variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting}>
          {initialData ? "Save Changes" : "Create Book"}
        </Button>
      </div>
    </form>
  );
};

export default BookForm;
