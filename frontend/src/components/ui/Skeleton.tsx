export function Skeleton({ height = 16, width = '100%' }: { height?: number; width?: number | string }) {
  return <div className="skeleton" style={{ height, width }} aria-hidden />;
}

export function SkeletonTable({ rows = 6 }: { rows?: number }) {
  return (
    <div className="stack" aria-label="Loading" role="status">
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} height={36} />
      ))}
    </div>
  );
}
