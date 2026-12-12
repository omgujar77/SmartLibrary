import { ArrowLeft, Home, ShieldAlert } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/common";
import { useAuth } from "../contexts/AuthContext";

const UnauthorizedPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const homePath = isAuthenticated ? "/app/dashboard" : "/login";

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <ShieldAlert className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-rose-600">
          403 Forbidden
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Access Denied
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          You do not have permission to view this page with your current role.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate(-1)}
          >
            Go Back
          </Button>
          <Link to={homePath}>
            <Button type="button" size="sm" icon={Home}>
              {isAuthenticated ? "Back to Dashboard" : "Go to Login"}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default UnauthorizedPage;
