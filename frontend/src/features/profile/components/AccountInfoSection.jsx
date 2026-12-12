import { ShieldCheck } from "lucide-react";
import { StatusBadge } from "../../../components/common";
import { formatDateTime } from "../../../utils/dateUtils";
import ProfileInfoCard from "./ProfileInfoCard";

const ROLE_LABELS = {
  SUPER_ADMIN: "Super Admin",
  LIBRARIAN: "Librarian",
  STUDENT: "Student",
};

const AccountInfoSection = ({ user }) => {
  const nestedProfile = user?.student_profile || user?.librarian_profile || null;
  const roleLabel = ROLE_LABELS[user?.role] || user?.role || "Unknown";

  const items = [
    { label: "User ID", value: user?.id ? `#${user.id}` : "—", mono: true },
    {
      label: "Account Role",
      render: <StatusBadge status={user?.role} label={roleLabel} />,
    },
  ];

  if (nestedProfile?.created_at) {
    items.push({
      label: "Profile Created",
      value: formatDateTime(nestedProfile.created_at),
    });
  }

  if (nestedProfile?.updated_at) {
    items.push({
      label: "Last Updated",
      value: formatDateTime(nestedProfile.updated_at),
    });
  }

  const securityNote =
    user?.role === "SUPER_ADMIN"
      ? "You can update your name and email using Edit Profile. Password changes and avatar uploads are not exposed by the current backend API."
      : "Account details, password changes, and role updates are managed by a Super Admin.";

  return (
    <ProfileInfoCard
      title="Account & Security"
      description="System identifiers and access level"
      icon={ShieldCheck}
      items={items}
      footerNote={securityNote}
    />
  );
};

export default AccountInfoSection;
