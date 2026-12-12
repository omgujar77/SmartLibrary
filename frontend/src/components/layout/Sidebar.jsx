
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  ArrowLeftRight,
  CalendarCheck,
  Wallet,
  Bell,
  FileChartColumn,
  UserCircle,
  Library,
  X,
} from "lucide-react";

const navigationItems = [
  {
    label: "Dashboard",
    path: "/app/dashboard",
    icon: LayoutDashboard,
    roles: ["SUPER_ADMIN", "LIBRARIAN", "STUDENT"],
  },
  {
    label: "User Management",
    path: "/app/users",
    icon: Users,
    roles: ["SUPER_ADMIN"],
  },
  {
    label: "Books",
    path: "/app/books",
    icon: BookOpen,
    roles: ["SUPER_ADMIN", "LIBRARIAN", "STUDENT"],
  },
  {
    label: "Circulation",
    path: "/app/circulation",
    icon: ArrowLeftRight,
    roles: ["SUPER_ADMIN", "LIBRARIAN"],
  },
  {
    label: "Reservations",
    path: "/app/reservations",
    icon: CalendarCheck,
    roles: ["SUPER_ADMIN", "LIBRARIAN", "STUDENT"],
  },
  {
    label: "Fines",
    path: "/app/fines",
    icon: Wallet,
    roles: ["SUPER_ADMIN", "LIBRARIAN", "STUDENT"],
  },
  {
    label: "Notifications",
    path: "/app/notifications",
    icon: Bell,
    roles: ["SUPER_ADMIN", "LIBRARIAN", "STUDENT"],
  },
  {
    label: "Reports",
    path: "/app/reports",
    icon: FileChartColumn,
    roles: ["SUPER_ADMIN", "LIBRARIAN", "STUDENT"],
  },
  {
    label: "My Profile",
    path: "/app/profile",
    icon: UserCircle,
    roles: ["SUPER_ADMIN", "LIBRARIAN", "STUDENT"],
  },
];

const Sidebar = ({ user, isOpen, onClose }) => {
  const userRole = user?.role;

  const visibleItems = navigationItems.filter((item) =>
    item.roles.includes(userRole)
  );

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white text-slate-900 transition-transform duration-300 lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="flex h-20 items-center justify-between border-b border-slate-200 px-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-600 p-2.5 text-white shadow-xs">
              <Library size={23} />
            </div>

            <div>
              <h1 className="text-base font-bold text-slate-900">Smart Library</h1>
              <p className="text-xs text-slate-500">Management System</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>

          <nav className="space-y-1">
            {visibleItems.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      isActive
                        ? "bg-indigo-50 font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/15"
                        : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`
                  }
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 p-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold text-slate-700">
              Smart Library System
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Library management workspace
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
