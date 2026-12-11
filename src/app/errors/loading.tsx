export default function Loading() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-6 py-12">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-foreground/10" />
      <div className="h-4 w-48 animate-pulse rounded bg-foreground/10" />
      <div className="mt-4 h-64 animate-pulse rounded-xl bg-foreground/5" />
    </main>
  );
}
