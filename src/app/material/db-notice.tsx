export function DbNotice() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 px-6 py-16">
      <h1 className="text-2xl font-bold">Base de dades no configurada</h1>
      <p className="text-foreground/70">
        Falta la variable <code className="font-mono">DATABASE_URL</code>. Crea la base de dades Neon des de Vercel i
        executa <code className="font-mono">npm run db:push</code> i <code className="font-mono">npm run ingest</code>.
      </p>
    </main>
  );
}
