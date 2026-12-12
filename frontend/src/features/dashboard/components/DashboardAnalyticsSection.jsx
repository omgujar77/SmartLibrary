import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import dashboardService from "../services/dashboardService";
import ChartCard from "./ChartCard";

const PIE_COLORS = [
  "#4f46e5",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#64748b",
];

const GroupByToggle = ({ value, onChange }) => (
  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
    {["day", "month"].map((mode) => (
      <button
        key={mode}
        type="button"
        onClick={() => onChange(mode)}
        className={[
          "rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors",
          value === mode
            ? "bg-white text-indigo-600 shadow-xs"
            : "text-slate-600 hover:text-slate-900",
        ].join(" ")}
      >
        {mode}
      </button>
    ))}
  </div>
);

const DashboardAnalyticsSection = ({ refreshKey = 0 }) => {
  const [circGroupBy, setCircGroupBy] = useState("day");
  const [finesGroupBy, setFinesGroupBy] = useState("day");

  const [circulation, setCirculation] = useState({
    loading: true,
    error: null,
    data: [],
  });
  const [popularBooks, setPopularBooks] = useState({
    loading: true,
    error: null,
    data: [],
  });
  const [categories, setCategories] = useState({
    loading: true,
    error: null,
    data: [],
  });
  const [finesTrends, setFinesTrends] = useState({
    loading: true,
    error: null,
    data: [],
  });
  const [overdue, setOverdue] = useState({
    loading: true,
    error: null,
    data: null,
  });

  const loadCirculation = useCallback(async () => {
    setCirculation((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await dashboardService.getCirculationAnalytics({
        group_by: circGroupBy,
      });
      setCirculation({
        loading: false,
        error: null,
        data: Array.isArray(res?.trends) ? res.trends : [],
      });
    } catch {
      setCirculation({
        loading: false,
        error: "Could not load circulation trends.",
        data: [],
      });
    }
  }, [circGroupBy]);

  const loadFinesTrends = useCallback(async () => {
    setFinesTrends((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await dashboardService.getFinesAnalytics({
        group_by: finesGroupBy,
      });
      const mapped = Array.isArray(res?.trends)
        ? res.trends.map((item) => ({
            ...item,
            total_collected: Number(item.total_collected) || 0,
          }))
        : [];
      setFinesTrends({ loading: false, error: null, data: mapped });
    } catch {
      setFinesTrends({
        loading: false,
        error: "Could not load fine collection trends.",
        data: [],
      });
    }
  }, [finesGroupBy]);

  const loadStaticAnalytics = useCallback(async () => {
    setPopularBooks((p) => ({ ...p, loading: true, error: null }));
    setCategories((p) => ({ ...p, loading: true, error: null }));
    setOverdue((p) => ({ ...p, loading: true, error: null }));

    const [popRes, catRes, ovRes] = await Promise.allSettled([
      dashboardService.getPopularBooksAnalytics({ limit: 8 }),
      dashboardService.getCategoryAnalytics(),
      dashboardService.getOverdueAnalytics(),
    ]);

    if (popRes.status === "fulfilled") {
      setPopularBooks({
        loading: false,
        error: null,
        data: Array.isArray(popRes.value?.books) ? popRes.value.books : [],
      });
    } else {
      setPopularBooks({
        loading: false,
        error: "Could not load popular books.",
        data: [],
      });
    }

    if (catRes.status === "fulfilled") {
      const list = Array.isArray(catRes.value?.categories)
        ? catRes.value.categories.filter((c) => (c.book_count || 0) > 0)
        : [];
      setCategories({ loading: false, error: null, data: list });
    } else {
      setCategories({
        loading: false,
        error: "Could not load category distribution.",
        data: [],
      });
    }

    if (ovRes.status === "fulfilled") {
      setOverdue({ loading: false, error: null, data: ovRes.value || null });
    } else {
      setOverdue({
        loading: false,
        error: "Could not load overdue analysis.",
        data: null,
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    dashboardService
      .getCirculationAnalytics({ group_by: circGroupBy })
      .then((res) => {
        if (active) {
          setCirculation({
            loading: false,
            error: null,
            data: Array.isArray(res?.trends) ? res.trends : [],
          });
        }
      })
      .catch(() => {
        if (active) {
          setCirculation({
            loading: false,
            error: "Could not load circulation trends.",
            data: [],
          });
        }
      });
    return () => {
      active = false;
    };
  }, [circGroupBy, refreshKey]);

  useEffect(() => {
    let active = true;
    dashboardService
      .getFinesAnalytics({ group_by: finesGroupBy })
      .then((res) => {
        if (active) {
          const mapped = Array.isArray(res?.trends)
            ? res.trends.map((item) => ({
                ...item,
                total_collected: Number(item.total_collected) || 0,
              }))
            : [];
          setFinesTrends({ loading: false, error: null, data: mapped });
        }
      })
      .catch(() => {
        if (active) {
          setFinesTrends({
            loading: false,
            error: "Could not load fine collection trends.",
            data: [],
          });
        }
      });
    return () => {
      active = false;
    };
  }, [finesGroupBy, refreshKey]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      dashboardService.getPopularBooksAnalytics({ limit: 8 }),
      dashboardService.getCategoryAnalytics(),
      dashboardService.getOverdueAnalytics(),
    ]).then(([popRes, catRes, ovRes]) => {
      if (!active) return;

      if (popRes.status === "fulfilled") {
        setPopularBooks({
          loading: false,
          error: null,
          data: Array.isArray(popRes.value?.books) ? popRes.value.books : [],
        });
      } else {
        setPopularBooks({
          loading: false,
          error: "Could not load popular books.",
          data: [],
        });
      }

      if (catRes.status === "fulfilled") {
        const list = Array.isArray(catRes.value?.categories)
          ? catRes.value.categories.filter((c) => (c.book_count || 0) > 0)
          : [];
        setCategories({ loading: false, error: null, data: list });
      } else {
        setCategories({
          loading: false,
          error: "Could not load category distribution.",
          data: [],
        });
      }

      if (ovRes.status === "fulfilled") {
        setOverdue({ loading: false, error: null, data: ovRes.value || null });
      } else {
        setOverdue({
          loading: false,
          error: "Could not load overdue analysis.",
          data: null,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const overdueBuckets = overdue.data
    ? [
        {
          bucket: "1–7 Days",
          count: Number(overdue.data.overdue_1_to_7_days) || 0,
        },
        {
          bucket: "8–30 Days",
          count: Number(overdue.data.overdue_8_to_30_days) || 0,
        },
        {
          bucket: "30+ Days",
          count: Number(overdue.data.overdue_more_than_30_days) || 0,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Circulation Trends"
          subtitle="Book issues vs. returns over time"
          loading={circulation.loading}
          error={circulation.error}
          isEmpty={circulation.data.length === 0}
          onRetry={loadCirculation}
          action={
            <GroupByToggle value={circGroupBy} onChange={setCircGroupBy} />
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={circulation.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="period" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey="issues"
                name="Issues"
                stroke="#4f46e5"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="returns"
                name="Returns"
                stroke="#10b981"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Fine Collection Trends"
          subtitle="Total fine payments collected"
          loading={finesTrends.loading}
          error={finesTrends.error}
          isEmpty={finesTrends.data.length === 0}
          onRetry={loadFinesTrends}
          action={
            <GroupByToggle value={finesGroupBy} onChange={setFinesGroupBy} />
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={finesTrends.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="period" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar
                dataKey="total_collected"
                name="Collected (₹)"
                fill="#4f46e5"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <ChartCard
          title="Popular Books"
          subtitle="Most frequently borrowed titles"
          loading={popularBooks.loading}
          error={popularBooks.error}
          isEmpty={popularBooks.data.length === 0}
          onRetry={loadStaticAnalytics}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={popularBooks.data} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
              <YAxis
                type="category"
                dataKey="title"
                width={110}
                tick={{ fontSize: 11 }}
              />
              <Tooltip />
              <Bar
                dataKey="borrow_count"
                name="Borrows"
                fill="#0ea5e9"
                radius={[0, 6, 6, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Category Distribution"
          subtitle="Books grouped by category"
          loading={categories.loading}
          error={categories.error}
          isEmpty={categories.data.length === 0}
          onRetry={loadStaticAnalytics}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={categories.data}
                dataKey="book_count"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={85}
                paddingAngle={2}
              >
                {categories.data.map((entry, idx) => (
                  <Cell
                    key={entry.id || entry.name || idx}
                    fill={PIE_COLORS[idx % PIE_COLORS.length]}
                  />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Overdue Breakdown"
          subtitle={
            overdue.data
              ? `Total overdue: ${overdue.data.total_overdue_loans ?? 0} (₹${overdue.data.total_outstanding_overdue_fine ?? "0.00"})`
              : "Active overdue loans by age"
          }
          loading={overdue.loading}
          error={overdue.error}
          isEmpty={
            !overdue.data ||
            (Number(overdue.data.total_overdue_loans) || 0) === 0
          }
          emptyTitle="No overdue loans"
          emptyDescription="All active loans are currently within their due dates."
          onRetry={loadStaticAnalytics}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={overdueBuckets}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar
                dataKey="count"
                name="Overdue Loans"
                fill="#f43f5e"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
};

export default DashboardAnalyticsSection;
