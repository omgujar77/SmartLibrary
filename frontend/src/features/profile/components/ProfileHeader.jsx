import { Mail, Pencil } from "lucide-react";
import { Avatar, Button, StatusBadge } from "../../../components/common";

const ROLE_META = {
  SUPER_ADMIN: { label: "Super Admin", variant: "info" },
  LIBRARIAN: { label: "Librarian", variant: "success" },
  STUDENT: { label: "Student", variant: "neutral" },
};

const ProfileHeader = ({ user, onEdit }) => {
  const fullName = [user?.first_name, user?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  const displayName = fullName || user?.username || "User";
  const roleMeta = ROLE_META[user?.role] || {
    label: user?.role || "User",
    variant: "neutral",
  };
  const canEdit = user?.role === "SUPER_ADMIN" && typeof onEdit === "function";

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4 min-w-0">
          <Avatar
            name={displayName}
            size="lg"
            className="h-16 w-16 text-lg"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-semibold text-slate-900 truncate">
                {displayName}
              </h1>
              <StatusBadge
                status={user?.role}
                label={roleMeta.label}
                variant={roleMeta.variant}
              />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
              {user?.username && <span>@{user.username}</span>}
              {user?.email && (
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{user.email}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {canEdit && (
          <div className="shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Pencil}
              onClick={onEdit}
            >
              Edit Profile
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};

export default ProfileHeader;
