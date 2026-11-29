export function LoadingSkeleton({
  label = "Carregando dados locais...",
}: {
  label?: string;
}) {
  return (
    <div role="status" aria-live="polite" className="space-y-5">
      <p className="font-mono text-xs text-[var(--text-muted)]">{label}</p>
      <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-24 animate-pulse border-b border-l border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)]/40 p-4 first:border-l-0 lg:border-b-0"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-64 animate-pulse rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-7" />
        <div className="h-64 animate-pulse rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-5" />
      </div>
    </div>
  );
}
