import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Eye,
  GraduationCap,
  Pencil,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Avatar,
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
import { extractApiError } from "../../books/services/bookService";
import dashboardService from "../../dashboard/services/dashboardService";
import userService from "../services/userService";

const PAGE_SIZE = 10;

const ORDERING_OPTIONS = [
  { value: "-date_joined", label: "Newest First" },
  { value: "date_joined", label: "Oldest First" },
  { value: "username", label: "Username (A–Z)" },
  { value: "-username", label: "Username (Z–A)" },
];

const UsersListPage = () => {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [ordering, setOrdering] = useState("-date_joined");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userStats, setUserStats] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await userService.listUsers({
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        ordering,
      });
      setUsers(res?.results || []);
      setCount(res?.count || 0);
    } catch (err) {
      setError(extractApiError(err, "Failed to load users."));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, ordering]);

  useEffect(() => {
    let active = true;
    userService
      .listUsers({
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        ordering,
      })
      .then((res) => {
        if (!active) return;
        setUsers(res?.results || []);
        setCount(res?.count || 0);
        setError(null);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, "Failed to load users."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, debouncedSearch, ordering]);

  useEffect(() => {
    let active = true;
    dashboardService
      .getSuperAdminDashboard()
      .then((res) => {
        if (active && res?.user_statistics) {
          setUserStats(res.user_statistics);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const columns = [
    {
      key: "name",
      header: "User",
      render: (row) => {
        const fullName =
          [row.first_name, row.last_name].filter(Boolean).join(" ") ||
          row.username;
        return (
          <div className="flex items-center gap-3">
            <Avatar name={fullName} size="sm" />
            <div>
              <button
                type="button"
                onClick={() => navigate(`/app/users/${row.id}`)}
                className="font-medium text-slate-900 hover:text-indigo-600 text-left"
              >
                {fullName}
              </button>
              <p className="text-xs text-slate-500">@{row.username}</p>
            </div>
          </div>
        );
      },
    },
    { key: "email", header: "Email" },
    {
      key: "role",
      header: "Role",
      render: (row) => <StatusBadge status={row.role} />,
    },
    {
      key: "identifier",
      header: "Student / Employee ID",
      render: (row) =>
        row.student_profile?.student_id ||
        row.librarian_profile?.employee_id ||
        "—",
    },
    {
      key: "department_designation",
      header: "Department / Designation",
      render: (row) =>
        row.student_profile?.department ||
        row.librarian_profile?.designation ||
        "—",
    },
  ];

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Manage student and librarian accounts across the library."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={UserPlus}
              onClick={() => navigate("/app/users/students/new")}
            >
              Add Student
            </Button>
            <Button
              size="sm"
              icon={ShieldCheck}
              onClick={() => navigate("/app/users/librarians/new")}
            >
              Add Librarian
            </Button>
          </>
        }
      />

      {userStats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            title="Total Users"
            value={userStats.total_users ?? 0}
            icon={Users}
          />
          <StatCard
            title="Students"
            value={userStats.total_students ?? 0}
            icon={GraduationCap}
          />
          <StatCard
            title="Librarians"
            value={userStats.total_librarians ?? 0}
            icon={ShieldCheck}
          />
          <StatCard
            title="Active Users"
            value={userStats.active_users ?? 0}
            icon={UserCheck}
          />
          <StatCard
            title="Inactive Users"
            value={userStats.inactive_users ?? 0}
            icon={UserX}
          />
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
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
            placeholder="Search username, email, or name..."
            className="w-full sm:max-w-sm"
          />
          <div className="w-full sm:w-48">
            <Select
              value={ordering}
              onChange={(e) => {
                setOrdering(e.target.value);
                setPage(1);
              }}
              options={ORDERING_OPTIONS}
            />
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Total matching:{" "}
          <span className="font-semibold text-slate-800">{count}</span>
        </p>
      </div>

      <DataTable
        columns={columns}
        data={users}
        loading={loading}
        error={error}
        onRetry={fetchUsers}
        emptyTitle="No users found"
        emptyDescription="Try adjusting your search query."
        actions={(row) => (
          <div className="inline-flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              icon={Eye}
              onClick={() => navigate(`/app/users/${row.id}`)}
            >
              View
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={Pencil}
              onClick={() => navigate(`/app/users/${row.id}/edit`)}
            >
              Edit
            </Button>
            {row.id !== currentUser?.id && (
              <Button
                variant="ghost"
                size="sm"
                icon={Trash2}
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                onClick={() => setDeleteTarget(row)}
              >
                Delete
              </Button>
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
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            const res = await userService.deleteUser(deleteTarget.id);
            toast.success(res?.message || "User deleted successfully.");
            setDeleteTarget(null);
            fetchUsers();
            dashboardService
              .getSuperAdminDashboard()
              .then((dash) => setUserStats(dash?.user_statistics || null))
              .catch(() => {});
          } catch (err) {
            toast.error(extractApiError(err, "Failed to delete user."));
          } finally {
            setDeleting(false);
          }
        }}
        title="Delete User"
        description={
          deleteTarget
            ? `Are you sure you want to permanently delete "${deleteTarget.username}"? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete User"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
};

export default UsersListPage;
