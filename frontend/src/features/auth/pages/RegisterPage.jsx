
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  BookOpen,
  UserRound,
  Mail,
  LockKeyhole,
  GraduationCap,
  Phone,
  CalendarDays,
  ArrowRight,
  Eye,
  EyeOff,
  ClipboardList,
} from "lucide-react";
import toast from "react-hot-toast";

import { useAuth } from "../../../contexts/AuthContext";
import authService from "../services/authService";

const registrationSchema = z.object({
  username: z.string().trim().min(1, "Username is required."),
  email: z
    .string()
    .trim()
    .min(1, "Email is required.")
    .email("Enter a valid email address."),
  password: z.string().min(8, "Password must contain at least 8 characters."),
  first_name: z.string().trim().min(1, "First name is required."),
  last_name: z.string().trim().min(1, "Last name is required."),
  student_id: z.string().trim().min(1, "Student ID is required."),
  department: z.string().trim().min(1, "Department is required."),
  course: z.string().trim().min(1, "Course is required."),
  year_of_study: z.coerce
    .number()
    .int("Enter a valid year.")
    .min(1, "Year of study is required."),
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Phone number must be exactly 10 digits."),
  address: z.string().trim().min(1, "Address is required."),
  enrollment_date: z.string().min(1, "Enrollment date is required."),
});

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10";

const RegistrationField = ({
  label,
  name,
  register,
  error,
  type = "text",
  placeholder,
  icon: Icon,
  ...props
}) => (
  <div>
    <label
      htmlFor={name}
      className="mb-2 block text-sm font-semibold text-slate-700"
    >
      {label}
    </label>

    <div className="relative">
      {Icon && (
        <Icon
          size={18}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
        />
      )}

      <input
        id={name}
        type={type}
        placeholder={placeholder}
        {...register(name)}
        {...props}
        className={`${inputClass} ${Icon ? "pl-11" : ""} ${
          error ? "border-red-400" : ""
        }`}
      />
    </div>

    {error && (
      <p className="mt-1.5 text-xs text-red-600">{error.message}</p>
    )}
  </div>
);

const RegisterPage = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registrationSchema),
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

  const getRegistrationError = (error) => {
    const data = error.response?.data;

    if (!error.response) {
      return "Unable to connect to the server. Please try again.";
    }

    if (data?.detail) return data.detail;

    if (typeof data === "object" && data !== null) {
      const messages = Object.entries(data)
        .map(([field, value]) => {
          const message = Array.isArray(value) ? value.join(", ") : value;
          return `${field.replaceAll("_", " ")}: ${message}`;
        })
        .filter(Boolean);

      if (messages.length) return messages.join(" | ");
    }

    return "Registration failed. Please check your information.";
  };

  const onSubmit = async (formData) => {
    try {
      setIsSubmitting(true);

      const studentData = {
        ...formData,
        year_of_study: Number(formData.year_of_study),
      };

      await authService.registerStudent(studentData);

      try {
        await login({
          username: formData.username,
          password: formData.password,
        });
        toast.success("Account created! Welcome to Smart Library.");
        navigate("/app/dashboard", { replace: true });
      } catch {
        toast.success("Student account created! Please sign in.");
        navigate("/login", {
          replace: true,
          state: { registered: true, username: formData.username },
        });
      }
    } catch (error) {
      toast.error(getRegistrationError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-xl shadow-slate-200/60">

        {/* Header */}
        <div className="border-b border-slate-100 px-6 py-7 sm:px-10">
          <Link to="/login" className="inline-flex items-center gap-3">
            <div className="rounded-xl bg-indigo-100 p-3 text-indigo-700">
              <BookOpen size={25} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Smart Library
              </h1>
              <p className="text-xs text-slate-500">
                Management System
              </p>
            </div>
          </Link>

          <div className="mt-8">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
              Student Registration
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">
              Create your account
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Complete the details below to register as a library student.
            </p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-8 sm:px-10">

          {/* Personal Information */}
          <section>
            <div className="mb-6 flex items-center gap-3">
              <div className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600">
                <UserRound size={20} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">
                  Personal Information
                </h3>
                <p className="text-xs text-slate-500">
                  Enter your basic personal details.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <RegistrationField
                label="First Name"
                name="first_name"
                placeholder="Enter first name"
                icon={UserRound}
                register={register}
                error={errors.first_name}
              />

              <RegistrationField
                label="Last Name"
                name="last_name"
                placeholder="Enter last name"
                icon={UserRound}
                register={register}
                error={errors.last_name}
              />

              <RegistrationField
                label="Email Address"
                name="email"
                type="email"
                placeholder="Enter email address"
                icon={Mail}
                register={register}
                error={errors.email}
              />

              <RegistrationField
                label="Phone Number"
                name="phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="Enter 10-digit phone number"
                onInput={(e) => {
                  e.target.value = e.target.value.replace(/\D/g, "").slice(0, 10);
                }}
                icon={Phone}
                register={register}
                error={errors.phone}
              />
            </div>

            <div className="mt-5">
              <label
                htmlFor="address"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Address
              </label>
              <textarea
                id="address"
                rows={3}
                placeholder="Enter your residential address"
                {...register("address")}
                className={`${inputClass} resize-y ${
                  errors.address ? "border-red-400" : ""
                }`}
              />
              {errors.address && (
                <p className="mt-1.5 text-xs text-red-600">
                  {errors.address.message}
                </p>
              )}
            </div>
          </section>

          <div className="my-9 border-t border-slate-100" />

          {/* Academic Information */}
          <section>
            <div className="mb-6 flex items-center gap-3">
              <div className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600">
                <GraduationCap size={20} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">
                  Academic Information
                </h3>
                <p className="text-xs text-slate-500">
                  Enter your college and enrollment details.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <RegistrationField
                label="Student ID"
                name="student_id"
                placeholder="Enter student ID"
                icon={ClipboardList}
                register={register}
                error={errors.student_id}
              />

              <RegistrationField
                label="Department"
                name="department"
                placeholder="e.g. Computer Science"
                icon={GraduationCap}
                register={register}
                error={errors.department}
              />

              <RegistrationField
                label="Course"
                name="course"
                placeholder="e.g. B.Tech"
                icon={BookOpen}
                register={register}
                error={errors.course}
              />

              <RegistrationField
                label="Year of Study"
                name="year_of_study"
                type="number"
                min="1"
                placeholder="e.g. 3"
                icon={CalendarDays}
                register={register}
                error={errors.year_of_study}
              />

              <RegistrationField
                label="Enrollment Date"
                name="enrollment_date"
                type="date"
                register={register}
                error={errors.enrollment_date}
              />
            </div>
          </section>

          <div className="my-9 border-t border-slate-100" />

          {/* Account Information */}
          <section>
            <div className="mb-6 flex items-center gap-3">
              <div className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600">
                <LockKeyhole size={20} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">
                  Account Information
                </h3>
                <p className="text-xs text-slate-500">
                  Create your login credentials.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <RegistrationField
                label="Username"
                name="username"
                placeholder="Choose a username"
                icon={UserRound}
                autoComplete="username"
                register={register}
                error={errors.username}
              />

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Password
                </label>

                <div className="relative">
                  <LockKeyhole
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Create a password"
                    autoComplete="new-password"
                    {...register("password")}
                    className={`${inputClass} pl-11 pr-12 ${
                      errors.password ? "border-red-400" : ""
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((previous) => !previous)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                {errors.password && (
                  <p className="mt-1.5 text-xs text-red-600">
                    {errors.password.message}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Submit */}
          <div className="mt-10 flex flex-col-reverse items-center justify-between gap-5 border-t border-slate-100 pt-7 sm:flex-row">
            <p className="text-sm text-slate-500">
              Already registered?{" "}
              <Link
                to="/login"
                className="font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Sign in
              </Link>
            </p>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isSubmitting ? "Creating account..." : "Create Student Account"}
              {!isSubmitting && <ArrowRight size={18} />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RegisterPage;
