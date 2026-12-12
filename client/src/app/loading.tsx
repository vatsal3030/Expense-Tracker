import {
  PageHeaderSkeleton,
  StatStripSkeleton,
  ListRowsSkeleton,
} from '@/components/ui/Skeletons';

export default function AppLoading() {
  return (
    <div className="min-h-screen bg-[#060608] text-[#F5F5F7]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <PageHeaderSkeleton />
        <StatStripSkeleton columns={3} />
        <ListRowsSkeleton rows={5} />
      </div>
    </div>
  );
}
