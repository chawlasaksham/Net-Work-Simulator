import { Fragment, useState } from "react";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { compareAlgorithms } from "../lib/api";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { ChevronRight, Zap, Trophy, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";

const NAMES = {
  dijkstra: "Dijkstra",
  bellman_ford: "Bellman-Ford",
  floyd_warshall: "Floyd-Warshall",
  a_star: "A*",
};

export default function AlgorithmComparison({ nodes, edges, source, target }) {
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);

  const run = async () => {
    try {
      setLoading(true);
      const out = await compareAlgorithms({ nodes, edges, source, target });
      setResults(out.results);
    } catch (e) {
      toast.error(e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  };

  // derived: best cost & fastest algorithm
  const entries = results ? Object.entries(results) : [];
  const validCosts = entries.map(([, r]) => r.cost).filter((c) => c !== null && c !== undefined);
  const optimalCost = validCosts.length ? Math.min(...validCosts) : null;
  const fastestKey = entries.length
    ? entries.reduce((best, [k, r]) =>
      !best || r.execution_time_ms < best[1].execution_time_ms ? [k, r] : best
      , null)?.[0]
    : null;

  return (
    <div className="space-y-5" data-testid="algo-comparison">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="overline">Benchmark</div>
          <h3 className="font-heading text-lg font-medium">
            All four algorithms · same problem, side-by-side
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Source <span className="font-mono">{source}</span> → Destination <span className="font-mono">{target}</span>.
            Different algorithms may find different optimal paths of equal cost.
          </p>
        </div>
        <Button
          data-testid="run-compare-btn"
          onClick={run}
          disabled={loading}
          className="rounded-none"
        >
          <Zap className="mr-1 h-4 w-4" />
          {loading ? "Running…" : "Run comparison"}
        </Button>
      </div>

      {results && optimalCost !== null && (
        <div className="grid gap-0 border border-border bg-white text-sm md:grid-cols-3">
          <div className="border-b border-border p-4 md:border-b-0 md:border-r">
            <div className="overline">Optimal cost</div>
            <div className="stat-value mt-1 text-xl text-primary">{optimalCost}</div>
            <div className="mt-1 text-xs text-muted-foreground">
              The minimum total weight for any valid path.
            </div>
          </div>
          <div className="border-b border-border p-4 md:border-b-0 md:border-r">
            <div className="overline">Fastest execution</div>
            <div className="stat-value mt-1 text-xl text-primary">{NAMES[fastestKey]}</div>
            <div className="mt-1 text-xs text-muted-foreground">
              {results[fastestKey]?.execution_time_ms.toFixed(3)} ms · lowest CPU time on this run.
            </div>
          </div>
          <div className="p-4">
            <div className="overline">Verdict</div>
            <div className="mt-1 text-sm">
              {validCosts.every((c) => c === optimalCost)
                ? "✓ All algorithms found the optimal cost."
                : "⚠ Some algorithms returned non-optimal results."}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              Equal-cost paths can still differ in node sequence (multiple optimal routes).
            </div>
          </div>
        </div>
      )}

      {results ? (
        <div className="border border-border bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-44">Algorithm</TableHead>
                <TableHead>Path</TableHead>
                <TableHead className="text-right">Cost</TableHead>
                <TableHead className="text-right">Time (ms)</TableHead>
                <TableHead>Complexity</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map(([key, r]) => {
                const isOptimal = r.cost === optimalCost;
                const isFastest = key === fastestKey;
                return (
                  <Fragment key={key}>
                    <TableRow data-testid={`compare-row-${key}`}>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <Badge variant="outline" className="rounded-none border-border">
                            {NAMES[key]}
                          </Badge>
                          {isOptimal ? (
                            <Badge className="rounded-none bg-emerald-600 text-[10px] uppercase tracking-widest">
                              <CheckCircle2 className="mr-0.5 h-3 w-3" /> optimal
                            </Badge>
                          ) : (
                            <Badge className="rounded-none bg-destructive text-[10px] uppercase tracking-widest">
                              <XCircle className="mr-0.5 h-3 w-3" /> sub-optimal
                            </Badge>
                          )}
                          {isFastest && (
                            <Badge className="rounded-none bg-primary text-[10px] uppercase tracking-widest">
                              <Trophy className="mr-0.5 h-3 w-3" /> fastest
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {(r.path || []).join(" → ") || "—"}
                      </TableCell>
                      <TableCell className="text-right font-mono">{r.cost ?? "—"}</TableCell>
                      <TableCell className="text-right font-mono">
                        {r.execution_time_ms.toFixed(3)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{r.complexity}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          data-testid={`toggle-steps-${key}`}
                          variant="ghost"
                          size="sm"
                          onClick={() => setExpanded(expanded === key ? null : key)}
                          className="rounded-none"
                        >
                          <ChevronRight
                            className={`h-4 w-4 transition-transform ${expanded === key ? "rotate-90" : ""
                              }`}
                          />
                        </Button>
                      </TableCell>
                    </TableRow>
                    {expanded === key && (
                      <TableRow>
                        <TableCell colSpan={7} className="bg-secondary p-0">
                          <div className="max-h-72 overflow-auto p-3 font-mono text-xs">
                            <div className="overline mb-2">Step-by-step iterations</div>
                            <div className="space-y-1">
                              {r.iterations.slice(0, 80).map((it, i) => (
                                <div key={i} className="border-l-2 border-primary pl-2">
                                  <span className="text-primary">#{it.step}</span>{" "}
                                  {it.current && (
                                    <span>
                                      current=<b>{it.current}</b>
                                    </span>
                                  )}
                                  {it.intermediate && (
                                    <span>
                                      via=<b>{it.intermediate}</b>
                                    </span>
                                  )}{" "}
                                  {it.updates && it.updates.length > 0 && (
                                    <span className="text-muted-foreground">
                                      {it.updates
                                        .slice(0, 6)
                                        .map(
                                          (u) =>
                                            `${u.from || ""}→${u.to}=${(
                                              u.new_dist ?? u.g
                                            )?.toFixed?.(2)}`
                                        )
                                        .join("  ")}
                                    </span>
                                  )}
                                </div>
                              ))}
                              {r.iterations.length > 80 && (
                                <div className="text-muted-foreground">
                                  …({r.iterations.length - 80} more)
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div
          className="flex h-48 items-center justify-center border border-dashed border-border bg-white text-sm text-muted-foreground"
          data-testid="compare-empty"
        >
          Click <span className="mx-1 font-mono uppercase">Run comparison</span> to benchmark all four algorithms.
        </div>
      )}
    </div>
  );
}
