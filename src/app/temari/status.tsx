const STATUS = {
  pending: { text: "Pendent", className: "bg-foreground/10 text-foreground/70" },
  proposed: { text: "Proposta IA", className: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300" },
  reviewed: { text: "Revisat", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300" },
} as const;

export function StatusBadge({ status }: { status: keyof typeof STATUS }) {
  const s = STATUS[status];
  return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${s.className}`}>{s.text}</span>;
}
