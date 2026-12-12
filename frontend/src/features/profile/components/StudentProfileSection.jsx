import { GraduationCap, Phone } from "lucide-react";
import { formatDate } from "../../../utils/dateUtils";
import ProfileInfoCard from "./ProfileInfoCard";

const StudentProfileSection = ({ studentProfile }) => {
  if (!studentProfile) {
    return (
      <ProfileInfoCard
        title="Academic Information"
        description="Student enrollment details"
        icon={GraduationCap}
        items={[
          {
            label: "Profile Status",
            value: "Student profile details are not yet available.",
            fullWidth: true,
          },
        ]}
      />
    );
  }

  return (
    <>
      <ProfileInfoCard
        title="Academic Information"
        description="Enrollment and academic records (read-only)"
        icon={GraduationCap}
        items={[
          { label: "Student ID", value: studentProfile.student_id, mono: true },
          { label: "Department", value: studentProfile.department },
          { label: "Course", value: studentProfile.course },
          { label: "Year of Study", value: studentProfile.year_of_study },
          {
            label: "Enrollment Date",
            value: formatDate(studentProfile.enrollment_date),
          },
        ]}
        footerNote="Academic details are managed by library administrators and cannot be edited directly."
      />

      <ProfileInfoCard
        title="Contact Information"
        description="Registered student contact details"
        icon={Phone}
        items={[
          { label: "Phone Number", value: studentProfile.phone },
          { label: "Address", value: studentProfile.address, fullWidth: true },
        ]}
      />
    </>
  );
};

export default StudentProfileSection;
