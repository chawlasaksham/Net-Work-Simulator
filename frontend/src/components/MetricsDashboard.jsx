import { useState } from "react";
import { Button } from "../components/ui/button";
import { simulateMetricsTimeseries } from "../lib/api";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { toast } from "sonner";

const COLORS = {
  latency: "#002FA7",
  throughput: "#10B981",
  pdr: "#F59E0B",
};

export default function MetricsDashboard({
  nodes,
  edges,
  source,
  target,
  algorithm,
  packetCount,
  lossRate,
  congestion,
  protocol,
}) {
  const [series, setSeries] = useState(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    try {
      setLoading(true);
      const out = await simulateMetricsTimeseries({
        nodes,
        edges,
        source,
        target,
        algorithm,
        packet_count: Math.max(10, packetCount),
        loss_rate: lossRate,
        congestion,
        protocol,
      });
      setSeries(out.series);
    } catch (e) {
      toast.error(e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  };

  const summary = series
    ? {
      avgLatency:
        series.reduce((s, p) => s + p.latency_ms, 0) / series.length,
      avgThroughput:
        series.reduce((s, p) => s + p.throughput_mbps, 0) / series.length,
      lastPdr: series[series.length - 1]?.pdr ?? 0,
      totalSent: series.reduce((s, p) => s + p.sent, 0),
      totalLost: series.reduce((s, p) => s + p.lost, 0),
    }
    : null;

  return (
    <div className="space-y-4" data-testid="metrics-dashboard">
      <div className="flex items-center justify-between">
        <div>
          <div className="overline">Network health</div>
          <h3 className="font-heading text-lg font-medium">
            Performance metrics · live time-series
          </h3>
        </div>
        <Button
          data-testid="run-metrics-btn"
          onClick={run}
          disabled={loading}
          className="rounded-none"
        >
          <BarChart3 className="mr-1 h-4 w-4" />
          {loading ? "Measuring…" : "Generate"}
        </Button>
      </div>

      {summary && (
        <div className="grid gap-0 border border-border bg-white md:grid-cols-4">
          <Stat label="Avg Latency" value={`${summary.avgLatency.toFixed(2)} ms`} />
          <Stat label="Avg Throughput" value={`${summary.avgThroughput.toFixed(2)} Mbps`} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Latency (ms)" testId="chart-latency">
          {series ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={series}>
                <CartesianGrid stroke="#e5e7eb" strokeDasharray="2 4" />
                <XAxis dataKey="t" stroke="#9ca3af" fontSize={10} />
                <YAxis stroke="#9ca3af" fontSize={10} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="latency_ms"
                  stroke={COLORS.latency}
                  strokeWidth={1.8}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart />
          )}
        </ChartCard>

        <ChartCard title="Throughput (Mbps)" testId="chart-throughput">
          {series ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={series}>
                <CartesianGrid stroke="#e5e7eb" strokeDasharray="2 4" />
                <XAxis dataKey="t" stroke="#9ca3af" fontSize={10} />
                <YAxis stroke="#9ca3af" fontSize={10} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="throughput_mbps"
                  stroke={COLORS.throughput}
                  strokeWidth={1.8}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart />
          )}
        </ChartCard>
      </div>
    </div>
  );
}

function Stat({ label, value, last }) {
  return (
    <div className={`p-4 ${last ? "" : "border-r border-border"}`}>
      <div className="overline">{label}</div>
      <div className="stat-value mt-1 text-2xl text-foreground">{value}</div>
    </div>
  );
}

function ChartCard({ title, children, testId, span }) {
  return (
    <div
      data-testid={testId}
      className={`border border-border bg-white p-4 ${span ? "lg:col-span-2" : ""}`}
    >
      <div className="overline mb-2">{title}</div>
      {children}
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
      Click <span className="mx-1 font-mono uppercase">Generate</span> to sample metrics.
    </div>
  );
}
