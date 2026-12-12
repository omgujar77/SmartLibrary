import { SkeletonCard, SkeletonTable } from "../../../components/common";

const DashboardSkeleton = () => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <SkeletonTable rows={4} columns={3} />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <SkeletonTable rows={4} columns={3} />
        </div>
      </div>
    </div>
  );
};

export default DashboardSkeleton;
