import { Network } from "lucide-react";

export default function TopBar() {
  return (
    <header
      data-testid="top-bar"
      className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-white px-6 py-4"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center border border-border bg-primary text-primary-foreground">
          <Network className="h-4 w-4" strokeWidth={2.25} />
        </div>
        <div className="font-heading text-base font-semibold tracking-tight">
          NetSim
        </div>
      </div>
      <a
        href="https://en.wikipedia.org/wiki/Shortest_path_problem"
        target="_blank"
        rel="noreferrer"
        className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground hover:text-primary"
        data-testid="docs-link"
      >
        Docs
      </a>
    </header>
  );
}
