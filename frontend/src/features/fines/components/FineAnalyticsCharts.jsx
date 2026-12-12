import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartCard from "../../dashboard/components/ChartCard";
import dashboardService from "../../dashboard/services/dashboardService";

const STATUS_COLORS = ["#f43f5e", "#f59e0b", "#10b981", "#64748b"];

const FineAnalyticsCharts = ({ summary = null, refreshKey = 0 }) => {
  const [groupBy, setGroupBy] = useState("day");
  const [trends, setTrends] = useState({
    loading: true,
    error: null,
    data: [],
  });

  useEffect(() => {
    let active = true;
    dashboardService
      .getFinesAnalytics({ group_by: groupBy })
      .then((res) => {
        if (!active) return;
        const mapped = Array.isArray(res?.trends)
          ? res.trends.map((item) => ({
              ...item,
              total_collected: Number(item.total_collected) || 0,
            }))
          : [];
        setTrends({ loading: false, error: null, data: mapped });
      })
      .catch(() => {
        if (active) {
          setTrends({
            loading: false,
            error: "Could not load fine collection trends.",
            data: [],
          });
        }
      });
    return () => {
      active = false;
    };
  }, [groupBy, refreshKey]);

  const statusDistribution = summary
    ? [
        { name: "Unpaid", value: Number(summary.unpaid_fine_count) || 0 },
        {
          name: "Partially Paid",
          value: Number(summary.partially_paid_fine_count) || 0,
        },
        { name: "Paid", value: Number(summary.paid_fine_count) || 0 },
        { name: "Waived", value: Number(summary.waived_fine_count) || 0 },
      ].filter((item) => item.value > 0)
    : [];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <ChartCard
        title="Fine Collection Trends"
        subtitle="Payments collected over time"
        loading={trends.loading}
        error={trends.error}
        isEmpty={trends.data.length === 0}
        action={
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            {["day", "month"].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setGroupBy(mode)}
                className={[
                  "rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors",
                  groupBy === mode
                    ? "bg-white text-indigo-600 shadow-xs"
                    : "text-slate-600 hover:text-slate-900",
                ].join(" ")}
              >
                {mode}
              </button>
            ))}
          </div>
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={trends.data}>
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

      <ChartCard
        title="Fine Status Distribution"
        subtitle="Breakdown of fine records by status"
        isEmpty={statusDistribution.length === 0}
        emptyTitle="No fine records"
        emptyDescription="Status breakdown will appear once fines are recorded."
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={statusDistribution}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={50}
              outerRadius={85}
              paddingAngle={2}
            >
              {statusDistribution.map((entry, idx) => (
                <Cell
                  key={entry.name}
                  fill={STATUS_COLORS[idx % STATUS_COLORS.length]}
                />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
};

export default FineAnalyticsCharts;
