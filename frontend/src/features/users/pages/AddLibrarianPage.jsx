import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { PageHeader } from "../../../components/common";
import { extractApiError } from "../../books/services/bookService";
import LibrarianCreateForm from "../components/LibrarianCreateForm";
import userService from "../services/userService";

const AddLibrarianPage = () => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    try {
      const created = await userService.createLibrarian(payload);
      toast.success("Librarian account created successfully.");
      if (created?.id) {
        navigate(`/app/users/${created.id}`);
      } else {
        navigate("/app/users");
      }
    } catch (err) {
      toast.error(extractApiError(err, "Failed to create librarian account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add Librarian"
        description="Create a new librarian staff account and employee profile."
        breadcrumb={[
          { label: "User Management", to: "/app/users" },
          { label: "Add Librarian" },
        ]}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <LibrarianCreateForm
          onSubmit={handleSubmit}
          onCancel={() => navigate("/app/users")}
          submitting={submitting}
        />
      </div>
    </div>
  );
};

export default AddLibrarianPage;
