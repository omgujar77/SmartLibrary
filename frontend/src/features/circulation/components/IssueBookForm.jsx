import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import toast from "react-hot-toast";
import {
  Button,
  Input,
  SearchInput,
  Select,
  StatusBadge,
  Textarea,
} from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import useDebounce from "../../../hooks/useDebounce";
import { formatDate } from "../../../utils/dateUtils";
import bookService, { extractApiError } from "../../books/services/bookService";
import userService from "../../users/services/userService";
import circulationService from "../services/circulationService";

const issueSchema = z.object({
  student_id: z
    .string()
    .trim()
    .min(1, "Student ID (user ID) is required.")
    .refine((val) => /^\d+$/.test(val), "Enter a valid numeric Student User ID."),
  copy_id: z
    .string()
    .trim()
    .min(1, "Physical copy selection is required.")
    .refine((val) => /^\d+$/.test(val), "Select a valid physical copy."),
  remarks: z.string().optional().or(z.literal("")),
});

const IssueBookForm = ({ onSuccess }) => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  const [bookSearch, setBookSearch] = useState("");
  const debouncedBookSearch = useDebounce(bookSearch, 300);
  const [books, setBooks] = useState([]);
  const [selectedBookId, setSelectedBookId] = useState("");
  const [copies, setCopies] = useState([]);
  const [loadingCopies, setLoadingCopies] = useState(false);

  const [studentSearch, setStudentSearch] = useState("");
  const debouncedStudentSearch = useDebounce(studentSearch, 300);
  const [studentOptions, setStudentOptions] = useState([]);

  const [submitting, setSubmitting] = useState(false);
  const [issuedLoan, setIssuedLoan] = useState(null);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(issueSchema),
    defaultValues: {
      student_id: "",
      copy_id: "",
      remarks: "",
    },
  });

  // Load active books for selection
  useEffect(() => {
    let active = true;
    bookService
      .listBooks({
        is_active: "true",
        search: debouncedBookSearch || undefined,
        page_size: 30,
      })
      .then((res) => {
        if (active) setBooks(res?.results || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [debouncedBookSearch]);

  // Load available physical copies when a book is selected
  useEffect(() => {
    if (!selectedBookId) return undefined;
    let active = true;
    bookService
      .listCopies({
        book: selectedBookId,
        status: "AVAILABLE",
        page_size: 50,
      })
      .then((res) => {
        if (active) {
          setCopies((res?.results || []).filter((c) => c.is_active));
        }
      })
      .catch(() => {
        if (active) setCopies([]);
      })
      .finally(() => {
        if (active) setLoadingCopies(false);
      });
    return () => {
      active = false;
    };
  }, [selectedBookId]);

  // Super Admin can search students via /auth/users/
  useEffect(() => {
    if (!isSuperAdmin) return undefined;
    let active = true;
    userService
      .listUsers({
        search: debouncedStudentSearch || undefined,
        page_size: 25,
      })
      .then((res) => {
        if (active) {
          const students = (res?.results || []).filter(
            (u) => u.role === "STUDENT"
          );
          setStudentOptions(students);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isSuperAdmin, debouncedStudentSearch]);

  const handleBookChange = (e) => {
    const nextBookId = e.target.value;
    setSelectedBookId(nextBookId);
    setValue("copy_id", "");
    if (nextBookId) {
      setLoadingCopies(true);
    } else {
      setCopies([]);
      setLoadingCopies(false);
    }
  };

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const payload = {
        student_id: Number(values.student_id),
        copy_id: Number(values.copy_id),
        remarks: values.remarks || "",
      };
      const result = await circulationService.issueBook(payload);
      setIssuedLoan(result);
      toast.success("Book issued successfully.");
      reset({ student_id: "", copy_id: "", remarks: "" });
      setSelectedBookId("");
      setCopies([]);
      onSuccess?.(result);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to issue book."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Student Selection */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              1. Student Identification
            </h3>

            {isSuperAdmin && (
              <div className="space-y-2">
                <SearchInput
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  onClear={() => setStudentSearch("")}
                  placeholder="Search student by name, username, email..."
                />
                <Select
                  label="Quick Select Student"
                  placeholder="Choose a student to fill ID"
                  options={studentOptions.map((s) => ({
                    value: String(s.id),
                    label: `${
                      [s.first_name, s.last_name].filter(Boolean).join(" ") ||
                      s.username
                    } (${s.student_profile?.student_id || s.username})`,
                  }))}
                  onChange={(e) => {
                    if (e.target.value) {
                      setValue("student_id", e.target.value, {
                        shouldValidate: true,
                      });
                    }
                  }}
                />
              </div>
            )}

            <Input
              label="Student User ID"
              type="number"
              required
              placeholder="Enter student's user ID (e.g. 3)"
              helperText={
                isSuperAdmin
                  ? "Auto-filled when you pick a student above, or enter user ID directly."
                  : "Enter the student's account user ID."
              }
              error={errors.student_id?.message}
              {...register("student_id")}
            />
          </div>

          {/* Book & Physical Copy Selection */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              2. Book & Physical Copy
            </h3>

            <SearchInput
              value={bookSearch}
              onChange={(e) => setBookSearch(e.target.value)}
              onClear={() => setBookSearch("")}
              placeholder="Search active books by title or ISBN..."
            />

            <Select
              label="Select Book"
              placeholder="Choose a book"
              value={selectedBookId}
              onChange={handleBookChange}
              options={books.map((b) => ({
                value: String(b.id),
                label: `${b.title}${b.isbn ? ` (${b.isbn})` : ""}`,
              }))}
            />

            <Select
              label="Available Physical Copy"
              required
              disabled={!selectedBookId || loadingCopies}
              placeholder={
                !selectedBookId
                  ? "Select a book first"
                  : loadingCopies
                    ? "Loading available copies..."
                    : copies.length === 0
                      ? "No available active copies"
                      : "Select an available copy"
              }
              options={copies.map((c) => ({
                value: String(c.id),
                label: `${c.accession_number}${
                  c.shelf_location ? ` — Shelf: ${c.shelf_location}` : ""
                }`,
              }))}
              error={errors.copy_id?.message}
              {...register("copy_id")}
            />
          </div>
        </div>

        <Textarea
          label="Remarks (Optional)"
          rows={3}
          placeholder="e.g. Issued for academic purposes"
          error={errors.remarks?.message}
          {...register("remarks")}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <Button type="submit" loading={submitting}>
            Issue Book
          </Button>
        </div>
      </form>

      {issuedLoan && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-2">
          <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
            <CheckCircle2 className="h-4 w-4" />
            <span>Loan Created — Loan #{issuedLoan.id}</span>
            <StatusBadge status={issuedLoan.status} />
          </div>
          <p className="text-xs text-emerald-700">
            Student User ID: {issuedLoan.student} · Copy ID:{" "}
            {issuedLoan.book_copy} · Issue Date:{" "}
            {formatDate(issuedLoan.issue_date)} · Due Date:{" "}
            <strong>{formatDate(issuedLoan.due_date)}</strong>
          </p>
        </div>
      )}
    </div>
  );
};

export default IssueBookForm;
