export default function AccountLoading() {
  return (
    <div role="status" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <span className="sr-only">Chargement de ton espace…</span>
      <div aria-hidden="true" className="motion-safe:animate-pulse">
        <div className="h-4 w-32 rounded bg-muted" />
        <div className="mt-4 h-12 w-2/3 max-w-md rounded bg-muted" />
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="notebook relative h-36 rounded-r-xl opacity-50"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
