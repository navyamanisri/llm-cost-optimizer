import Link from 'next/link';

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-base font-bold tracking-tight text-slate-900"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-xs font-extrabold text-teal-400">
            M
          </span>
          <span>LLM Cost Optimizer</span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex"
        >
          <a href="#how-it-works" className="transition hover:text-slate-900">
            How It Works
          </a>
          <a href="#optimizer" className="transition hover:text-slate-900">
            Calculator
          </a>
          <a href="#pricing" className="transition hover:text-slate-900">
            Pricing &amp; Math
          </a>
          <a href="#faq" className="transition hover:text-slate-900">
            FAQ
          </a>
        </nav>

        <a
          href="#optimizer"
          className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          Audit My Spend
        </a>
      </div>
    </header>
  );
}
