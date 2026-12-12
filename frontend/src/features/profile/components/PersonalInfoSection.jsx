import { User } from "lucide-react";
import ProfileInfoCard from "./ProfileInfoCard";

const PersonalInfoSection = ({ user }) => {
  const nestedProfile = user?.student_profile || user?.librarian_profile || null;

  const items = [
    { label: "First Name", value: user?.first_name },
    { label: "Last Name", value: user?.last_name },
    { label: "Username", value: user?.username, mono: true },
    { label: "Email Address", value: user?.email },
  ];

  if (nestedProfile) {
    items.push(
      { label: "Phone Number", value: nestedProfile.phone },
      { label: "Address", value: nestedProfile.address, fullWidth: true }
    );
  }

  return (
    <ProfileInfoCard
      title="Personal Information"
      description="Basic identity and contact details on your account"
      icon={User}
      items={items}
    />
  );
};

export default PersonalInfoSection;
