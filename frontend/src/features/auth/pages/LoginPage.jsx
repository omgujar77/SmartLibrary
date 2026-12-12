
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    BookOpen,
    Eye,
    EyeOff,
    LockKeyhole,
    UserRound,
    ArrowRight,
    Library,
} from "lucide-react";
import toast from "react-hot-toast";

import { useAuth } from "../../../contexts/AuthContext";

const loginSchema = z.object({
    username: z
        .string()
        .trim()
        .min(1, "Username is required."),
    password: z
        .string()
        .min(1, "Password is required."),
});

const LoginPage = () => {
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const registeredUsername = location.state?.registered
        ? location.state.username || ""
        : "";

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            username: registeredUsername,
            password: "",
        },
    });

    const getLoginError = (error) => {
        const data = error.response?.data;

        if (data?.detail) return data.detail;
        if (data?.non_field_errors?.length) {
            return data.non_field_errors[0];
        }
        if (data?.username?.length) return data.username[0];
        if (data?.password?.length) return data.password[0];

        if (!error.response) {
            return "Unable to connect to the server. Please check your connection.";
        }

        return "Login failed. Please check your credentials and try again.";
    };

    const onSubmit = async (formData) => {
        try {
            setIsSubmitting(true);

            await login({
                username: formData.username,
                password: formData.password,
            });

            toast.success("Login successful!");

            const destination = location.state?.from?.pathname || "/app/dashboard";
            navigate(destination, { replace: true });
        } catch (error) {
            toast.error(getLoginError(error));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-10">
            <div className="w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-200/70 border border-slate-100 grid lg:grid-cols-2">

                {/* Left branding section */}
                <div className="hidden lg:flex flex-col justify-between bg-indigo-700 p-12 text-white relative overflow-hidden">
                    <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-indigo-500/30" />
                    <div className="absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-indigo-900/30" />

                    <div className="relative z-10">
                        <div className="flex items-center gap-3">
                            <div className="rounded-xl bg-white/15 p-3">
                                <BookOpen size={28} />
                            </div>
                            <div>
                                <h1 className="text-xl font-bold">Smart Library</h1>
                                <p className="text-xs text-indigo-200">Management System</p>
                            </div>
                        </div>

                        <div className="mt-24">
                            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-200">
                                Welcome back
                            </p>

                            <h2 className="mt-5 text-4xl font-bold leading-tight">
                                Your library,
                                <br />
                                intelligently managed.
                            </h2>

                            <p className="mt-6 max-w-sm leading-7 text-indigo-100">
                                Access books, manage circulation, track reservations and
                                stay connected with your library from one place.
                            </p>
                        </div>
                    </div>

                    <div className="relative z-10 flex items-center gap-2 text-sm text-indigo-200">
                        <Library size={17} />
                        <span>Smart Library Management System</span>
                    </div>
                </div>

                {/* Login form section */}
                <div className="flex items-center justify-center px-6 py-12 sm:px-12 lg:px-14">
                    <div className="w-full max-w-md">

                        <div className="mb-9 lg:hidden">
                            <div className="inline-flex rounded-xl bg-indigo-100 p-3 text-indigo-700">
                                <BookOpen size={28} />
                            </div>
                            <h1 className="mt-3 text-xl font-bold text-slate-900">
                                Smart Library
                            </h1>
                            <p className="text-sm text-slate-500">
                                Management System
                            </p>
                        </div>

                        <div>
                            <p className="text-sm font-semibold text-indigo-600">
                                ACCOUNT ACCESS
                            </p>
                            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                                Sign in to your account
                            </h2>
                            <p className="mt-2 text-sm leading-6 text-slate-500">
                                Enter your account details to access the library system.
                            </p>
                        </div>

                        <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-6">

                            {/* Username */}
                            <div>
                                <label
                                    htmlFor="username"
                                    className="mb-2 block text-sm font-semibold text-slate-700"
                                >
                                    Username
                                </label>

                                <div className="relative">
                                    <UserRound
                                        size={18}
                                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                    />

                                    <input
                                        id="username"
                                        type="text"
                                        autoComplete="username"
                                        placeholder="Enter your username"
                                        {...register("username")}
                                        className={`w-full rounded-xl border bg-white py-3.5 pl-11 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 ${errors.username
                                                ? "border-red-400"
                                                : "border-slate-200"
                                            }`}
                                    />
                                </div>

                                {errors.username && (
                                    <p className="mt-1.5 text-xs text-red-600">
                                        {errors.username.message}
                                    </p>
                                )}
                            </div>

                            {/* Password */}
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
                                        autoComplete="current-password"
                                        placeholder="Enter your password"
                                        {...register("password")}
                                        className={`w-full rounded-xl border bg-white py-3.5 pl-11 pr-12 text-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 ${errors.password
                                                ? "border-red-400"
                                                : "border-slate-200"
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

                            {/* Submit */}
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {isSubmitting ? "Signing in..." : "Sign in"}
                                {!isSubmitting && <ArrowRight size={18} />}
                            </button>
                        </form>

                        <div className="mt-8 border-t border-slate-100 pt-6 text-center">
                            <p className="text-sm text-slate-500">
                                Don't have a student account?{" "}
                                <Link
                                    to="/register"
                                    className="font-semibold text-indigo-600 hover:text-indigo-700"
                                >
                                    Register here
                                </Link>
                            </p>
                        </div>

                        <p className="mt-8 text-center text-xs text-slate-400">
                            Secure access to your library management system.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LoginPage;
