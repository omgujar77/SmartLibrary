import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { z } from "zod";
import { Button, Input, Modal } from "../../../components/common";
import { extractApiError } from "../../books/services/bookService";
import profileService from "../services/profileService";

const editProfileSchema = z.object({
  first_name: z
    .string()
    .trim()
    .min(1, "First name is required.")
    .max(150, "First name must be 150 characters or less."),
  last_name: z
    .string()
    .trim()
    .min(1, "Last name is required.")
    .max(150, "Last name must be 150 characters or less."),
  email: z
    .string()
    .trim()
    .min(1, "Email is required.")
    .email("Enter a valid email address."),
});

const EditProfileModal = ({ isOpen, onClose, user, onSuccess }) => {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      first_name: user?.first_name || "",
      last_name: user?.last_name || "",
      email: user?.email || "",
    },
  });

  useEffect(() => {
    if (isOpen && user) {
      reset({
        first_name: user.first_name || "",
        last_name: user.last_name || "",
        email: user.email || "",
      });
    }
  }, [isOpen, user, reset]);

  const onSubmit = async (values) => {
    if (!user?.id) return;
    try {
      await profileService.updateSuperAdminOwnProfile(user.id, values);
      toast.success("Profile updated successfully.");
      if (onSuccess) {
        await onSuccess();
      }
      onClose();
    } catch (err) {
      const data = err?.response?.data;
      if (data && typeof data === "object" && !Array.isArray(data)) {
        let handledField = false;
        ["first_name", "last_name", "email"].forEach((field) => {
          if (data[field]) {
            const msg = Array.isArray(data[field])
              ? data[field].join(" ")
              : String(data[field]);
            setError(field, { type: "server", message: msg });
            handledField = true;
          }
        });
        if (handledField) return;
      }
      toast.error(extractApiError(err, "Failed to update profile."));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Profile"
      description="Update your Super Admin account details."
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="First Name"
            required
            placeholder="Enter first name"
            error={errors.first_name?.message}
            {...register("first_name")}
          />
          <Input
            label="Last Name"
            required
            placeholder="Enter last name"
            error={errors.last_name?.message}
            {...register("last_name")}
          />
        </div>

        <Input
          label="Email Address"
          type="email"
          required
          placeholder="Enter email address"
          error={errors.email?.message}
          {...register("email")}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default EditProfileModal;
