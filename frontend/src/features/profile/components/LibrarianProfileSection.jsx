import { Briefcase, Phone } from "lucide-react";
import { formatDate } from "../../../utils/dateUtils";
import ProfileInfoCard from "./ProfileInfoCard";

const LibrarianProfileSection = ({ librarianProfile }) => {
  if (!librarianProfile) {
    return (
      <ProfileInfoCard
        title="Employment Information"
        description="Librarian staff details"
        icon={Briefcase}
        items={[
          {
            label: "Profile Status",
            value: "Librarian profile details are not yet available.",
            fullWidth: true,
          },
        ]}
      />
    );
  }

  return (
    <>
      <ProfileInfoCard
        title="Employment Information"
        description="Staff role and joining details (read-only)"
        icon={Briefcase}
        items={[
          {
            label: "Employee ID",
            value: librarianProfile.employee_id,
            mono: true,
          },
          { label: "Designation", value: librarianProfile.designation },
          {
            label: "Joining Date",
            value: formatDate(librarianProfile.joining_date),
          },
        ]}
        footerNote="Staff employment details are managed by a Super Admin."
      />

      <ProfileInfoCard
        title="Contact Information"
        description="Registered staff contact details"
        icon={Phone}
        items={[
          { label: "Phone Number", value: librarianProfile.phone },
          { label: "Address", value: librarianProfile.address, fullWidth: true },
        ]}
      />
    </>
  );
};

export default LibrarianProfileSection;
