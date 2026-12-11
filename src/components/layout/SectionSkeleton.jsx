import { Skeleton } from 'primereact/skeleton';

/**
 * Loading placeholder shaped like a standard section card. Render it where the
 * section will appear so the page settles in place, with no loading copy.
 */
export default function SectionSkeleton({ rows = 2, className = '' }) {
  return (
    <section
      aria-busy="true"
      aria-label="Loading"
      className={`flex flex-col gap-5 rounded-lg border border-border bg-surface p-6 ${className}`}
    >
      <Skeleton width="40%" height="1rem" />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: rows * 2 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2">
            <Skeleton width="30%" height="0.75rem" />
            <Skeleton width="70%" height="1rem" />
          </div>
        ))}
      </div>
    </section>
  );
}
