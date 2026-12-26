/** Shown instead of the app when the server refuses the visitor. Deliberately says no more. */
export function Forbidden() {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div role="alert">
        <h1 className="text-5xl font-semibold">403</h1>
        <p className="mt-2 text-lg">Forbidden</p>
      </div>
    </main>
  );
}
