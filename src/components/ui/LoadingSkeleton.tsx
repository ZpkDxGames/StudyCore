export function LoadingSkeleton({
  label = "Carregando dados locais...",
}: {
  label?: string;
}) {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <p className="text-xs text-[var(--text-muted)]">{label}</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-24 animate-pulse rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]"
          />
        ))}
      </div>
      <div className="h-52 animate-pulse rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]" />
    </div>
  );
}
