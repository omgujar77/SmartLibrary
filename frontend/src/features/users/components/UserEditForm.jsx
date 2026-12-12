import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, StatusBadge } from "../../../components/common";

const editSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  first_name: z.string().trim().optional().or(z.literal("")),
  last_name: z.string().trim().optional().or(z.literal("")),
});

const UserEditForm = ({
  userData,
  onSubmit,
  onCancel,
  submitting = false,
}) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(editSchema),
    defaultValues: {
      email: "",
      first_name: "",
      last_name: "",
    },
  });

  useEffect(() => {
    if (userData) {
      reset({
        email: userData.email || "",
        first_name: userData.first_name || "",
        last_name: userData.last_name || "",
      });
    }
  }, [userData, reset]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-4 border border-slate-200 text-sm">
        <div>
          <span className="text-xs text-slate-500 block">Username</span>
          <span className="font-semibold text-slate-900">
            {userData?.username}
          </span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">Role</span>
          <StatusBadge status={userData?.role} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Email"
          type="email"
          required
          error={errors.email?.message}
          {...register("email")}
          wrapperClassName="sm:col-span-2"
        />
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
      </div>

      <p className="text-xs text-slate-500">
        Note: Role, username, and profile identifiers are read-only. Use
        Deactivate / Reactivate actions on the user details page to manage
        account status.
      </p>

      <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
        <Button variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting}>
          Save Changes
        </Button>
      </div>
    </form>
  );
};

export default UserEditForm;
