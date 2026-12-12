import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Textarea } from "../../../components/common";

const studentSchema = z.object({
  username: z.string().trim().min(3, "Username must be at least 3 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .regex(/[A-Za-z]/, "Password must include at least one letter.")
    .regex(/\d/, "Password must include at least one number."),
  first_name: z.string().trim().optional().or(z.literal("")),
  last_name: z.string().trim().optional().or(z.literal("")),
  student_id: z.string().trim().min(1, "Student ID is required.").max(30),
  department: z.string().trim().max(100).optional().or(z.literal("")),
  course: z.string().trim().max(100).optional().or(z.literal("")),
  year_of_study: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) =>
        val === "" ||
        (/^\d+$/.test(val) && Number(val) >= 1 && Number(val) <= 10),
      "Year of study must be between 1 and 10."
    ),
  phone: z.string().trim().max(15).optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  enrollment_date: z.string().optional().or(z.literal("")),
});

const StudentCreateForm = ({ onSubmit, onCancel, submitting = false }) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      first_name: "",
      last_name: "",
      student_id: "",
      department: "",
      course: "",
      year_of_study: "",
      phone: "",
      address: "",
      enrollment_date: "",
    },
  });

  const handleFormSubmit = (values) => {
    onSubmit({
      username: values.username,
      email: values.email,
      password: values.password,
      first_name: values.first_name || "",
      last_name: values.last_name || "",
      student_id: values.student_id,
      department: values.department || "",
      course: values.course || "",
      year_of_study: values.year_of_study ? Number(values.year_of_study) : null,
      phone: values.phone || "",
      address: values.address || "",
      enrollment_date: values.enrollment_date ? values.enrollment_date : null,
    });
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
          Account Credentials
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Username"
            required
            placeholder="e.g. john_doe"
            error={errors.username?.message}
            {...register("username")}
          />
          <Input
            label="Email"
            type="email"
            required
            placeholder="student@example.com"
            error={errors.email?.message}
            {...register("email")}
          />
          <Input
            label="Password"
            type="password"
            required
            placeholder="Minimum 8 characters"
            error={errors.password?.message}
            {...register("password")}
          />
          <Input
            label="Student ID"
            required
            placeholder="e.g. STU-2026-001"
            error={errors.student_id?.message}
            {...register("student_id")}
          />
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
          Personal & Academic Details
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="First Name"
            placeholder="First name"
            error={errors.first_name?.message}
            {...register("first_name")}
          />
          <Input
            label="Last Name"
            placeholder="Last name"
            error={errors.last_name?.message}
            {...register("last_name")}
          />
          <Input
            label="Department"
            placeholder="e.g. Computer Science"
            error={errors.department?.message}
            {...register("department")}
          />
          <Input
            label="Course"
            placeholder="e.g. B.Tech"
            error={errors.course?.message}
            {...register("course")}
          />
          <Input
            label="Year of Study"
            type="number"
            min={1}
            max={10}
            placeholder="1–10"
            error={errors.year_of_study?.message}
            {...register("year_of_study")}
          />
          <Input
            label="Phone"
            placeholder="Contact number"
            error={errors.phone?.message}
            {...register("phone")}
          />
          <Input
            label="Enrollment Date"
            type="date"
            error={errors.enrollment_date?.message}
            {...register("enrollment_date")}
          />
        </div>
        <Textarea
          label="Address"
          rows={3}
          placeholder="Optional residential address"
          error={errors.address?.message}
          {...register("address")}
        />
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
        <Button variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting}>
          Create Student
        </Button>
      </div>
    </form>
  );
};

export default StudentCreateForm;
