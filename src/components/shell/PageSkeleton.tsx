export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton h-6 w-48 mb-2" />
      <div className="skeleton h-4 w-72 mb-6" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="skeleton h-32 rounded-lg" />
        <div className="skeleton h-32 rounded-lg" />
        <div className="skeleton h-32 rounded-lg" />
        <div className="skeleton h-64 rounded-lg md:col-span-2" />
        <div className="skeleton h-64 rounded-lg" />
      </div>
    </div>
  );
}
