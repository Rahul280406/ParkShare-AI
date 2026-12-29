import { Skeleton } from "@/components/ui/display";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading"><Skeleton className="h-9 w-56" /><Skeleton className="mt-3 h-5 w-80 max-w-full" />
      <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-26 rounded-card" />)}</div>
      <div className="mt-6 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-card" />)}</div></div>
  );
}
