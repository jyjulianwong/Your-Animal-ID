import { Paw } from "./Icons";

export function Header() {
  return (
    <header className="flex items-center justify-center gap-2 px-4 pt-5 sm:pt-7">
      <span className="grid h-10 w-10 place-items-center rounded-2xl border-[3px] border-primary-shade bg-primary text-cream">
        <Paw className="h-6 w-6" />
      </span>
      <h1 className="text-2xl font-semibold text-ink">Your Animal ID</h1>
      <span className="tag-alpha" title="An early build: expect rough edges">
        Alpha
      </span>
    </header>
  );
}
