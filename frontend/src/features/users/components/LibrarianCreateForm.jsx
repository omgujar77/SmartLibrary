import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Textarea } from "../../../components/common";

const librarianSchema = z.object({
  username: z.string().trim().min(3, "Username must be at least 3 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .regex(/[A-Za-z]/, "Password must include at least one letter.")
    .regex(/\d/, "Password must include at least one number."),
  first_name: z.string().trim().optional().or(z.literal("")),
  last_name: z.string().trim().optional().or(z.literal("")),
  employee_id: z.string().trim().min(1, "Employee ID is required.").max(30),
  designation: z.string().trim().max(100).optional().or(z.literal("")),
  phone: z.string().trim().max(15).optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  joining_date: z.string().optional().or(z.literal("")),
});

const LibrarianCreateForm = ({ onSubmit, onCancel, submitting = false }) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(librarianSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      first_name: "",
      last_name: "",
      employee_id: "",
      designation: "",
      phone: "",
      address: "",
      joining_date: "",
    },
  });

  const handleFormSubmit = (values) => {
    onSubmit({
      username: values.username,
      email: values.email,
      password: values.password,
      first_name: values.first_name || "",
      last_name: values.last_name || "",
      employee_id: values.employee_id,
      designation: values.designation || "",
      phone: values.phone || "",
      address: values.address || "",
      joining_date: values.joining_date ? values.joining_date : null,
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
            placeholder="e.g. lib_sarah"
            error={errors.username?.message}
            {...register("username")}
          />
          <Input
            label="Email"
            type="email"
            required
            placeholder="librarian@example.com"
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
            label="Employee ID"
            required
            placeholder="e.g. EMP-2026-001"
            error={errors.employee_id?.message}
            {...register("employee_id")}
          />
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
          Staff Details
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
            label="Designation"
            placeholder="e.g. Assistant Librarian"
            error={errors.designation?.message}
            {...register("designation")}
          />
          <Input
            label="Phone"
            placeholder="Contact number"
            error={errors.phone?.message}
            {...register("phone")}
          />
          <Input
            label="Joining Date"
            type="date"
            error={errors.joining_date?.message}
            {...register("joining_date")}
          />
        </div>
        <Textarea
          label="Address"
          rows={3}
          placeholder="Optional address"
          error={errors.address?.message}
          {...register("address")}
        />
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
        <Button variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting}>
          Create Librarian
        </Button>
      </div>
    </form>
  );
};

export default LibrarianCreateForm;
