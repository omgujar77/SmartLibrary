import { Bell, BellRing, Calendar, MailOpen } from "lucide-react";
import { StatCard } from "../../../components/common";

const NotificationSummaryCards = ({ summary }) => {
  if (!summary) return null;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        title="Total Notifications"
        value={summary.total_notifications ?? 0}
        icon={Bell}
      />
      <StatCard
        title="Unread"
        value={summary.unread_notifications ?? 0}
        icon={BellRing}
      />
      <StatCard
        title="Read"
        value={summary.read_notifications ?? 0}
        icon={MailOpen}
      />
      <StatCard
        title="Received Today"
        value={summary.notifications_today ?? 0}
        icon={Calendar}
      />
    </div>
  );
};

export default NotificationSummaryCards;
