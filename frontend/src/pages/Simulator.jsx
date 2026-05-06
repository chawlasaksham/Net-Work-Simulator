import { useEffect, useMemo, useRef, useState } from "react";
import TopBar from "../components/TopBar";
import NetworkGraph from "../components/NetworkGraph";
import ControlPanel from "../components/ControlPanel";
import AlgorithmComparison from "../components/AlgorithmComparison";
import MetricsDashboard from "../components/MetricsDashboard";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/tabs";
import { DEFAULT_EDGES, DEFAULT_NODES } from "../lib/defaultNetwork";
import { runShortestPath, simulatePackets } from "../lib/api";
import { toast } from "sonner";

const STORAGE_KEY = "netsim:topology:v1";

function loadTopology() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.nodes && parsed.edges) return parsed;
    }
  } catch (_) {
    // ignore
  }
  return { nodes: DEFAULT_NODES, edges: DEFAULT_EDGES };
}

export default function Simulator() {
  const initial = useRef(loadTopology()).current;

  const [nodes, setNodes] = useState(initial.nodes);
  const [edges, setEdges] = useState(initial.edges);
  const [source, setSource] = useState(initial.nodes[0]?.id || "R1");
  const [target, setTarget] = useState(
    initial.nodes[initial.nodes.length - 1]?.id || "R6"
  );
  const [algorithm, setAlgorithm] = useState("dijkstra");
  const [activePath, setActivePath] = useState([]);
  const [pathInfo, setPathInfo] = useState(null);
  const [running, setRunning] = useState(false);
  const [packetsFlight, setPacketsFlight] = useState(null);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [lossRate, setLossRate] = useState(0.05);
  const [protocol, setProtocol] = useState("tcp");
  const [packetSummary, setPacketSummary] = useState(null);

  const correct = Math.round(20 * (1 - lossRate));

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ nodes, edges }));
  }, [nodes, edges]);

  useEffect(() => {
    const ids = new Set(nodes.map((n) => n.id));
    if (!ids.has(source) && nodes[0]) setSource(nodes[0].id);
    if (!ids.has(target) && nodes[nodes.length - 1]) setTarget(nodes[nodes.length - 1].id);
  }, [nodes, source, target]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );
  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) || null,
    [edges, selectedEdgeId]
  );

  const addNode = () => {
    let n = nodes.length + 1;
    let id = `R${n}`;
    const ids = new Set(nodes.map((x) => x.id));
    while (ids.has(id)) {
      n += 1;
      id = `R${n}`;
    }
    const x = 100 + Math.random() * 600;
    const y = 80 + Math.random() * 360;
    setNodes((ns) => [...ns, { id, label: id, x, y }]);
    toast.success(`Node ${id} added`);
  };

  const addEdge = ({ source: s, target: t, cost, bandwidth, latency }) => {
    const id = `e_${Date.now()}`;
    setEdges((es) => [...es, { id, source: s, target: t, cost, bandwidth, latency }]);
    toast.success(`Edge ${s} ↔ ${t}`);
  };

  const deleteSelected = () => {
    if (selectedEdgeId) {
      setEdges((es) => es.filter((e) => e.id !== selectedEdgeId));
      setSelectedEdgeId(null);
      toast.success("Edge removed");
      return;
    }
    if (selectedNodeId) {
      const id = selectedNodeId;
      setNodes((ns) => ns.filter((n) => n.id !== id));
      setEdges((es) => es.filter((e) => e.source !== id && e.target !== id));
      setSelectedNodeId(null);
      toast.success(`Node ${id} removed`);
    }
  };

  const resetNetwork = () => {
    setNodes(DEFAULT_NODES);
    setEdges(DEFAULT_EDGES);
    setSource("R1");
    setTarget("R6");
    setActivePath([]);
    setPathInfo(null);
    setPacketsFlight(null);
    setPacketSummary(null);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    toast.success("Network reset");
  };

  const updateEdge = (newEdge) => {
    setEdges((es) => es.map((e) => (e.id === newEdge.id ? newEdge : e)));
  };

  const handleNodeClick = (n) => {
    setSelectedEdgeId(null);
    setSelectedNodeId(n.id);
  };
  const handleEdgeClick = (e) => {
    setSelectedNodeId(null);
    setSelectedEdgeId(e.id);
  };
  const handleCanvasClick = () => {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  };
  const handleNodeDrag = (id, x, y) => {
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, x, y } : n)));
  };

  const runPath = async () => {
    try {
      setRunning(true);
      setPacketsFlight(null);
      const out = await runShortestPath({ nodes, edges, source, target, algorithm });
      if (!out.path || out.path.length === 0) {
        toast.error("No path found");
        setActivePath([]);
        setPathInfo(null);
        return;
      }
      setActivePath(out.path);
      setPathInfo(out);
      // Also play a small packet animation along the discovered path
      const demoPackets = Array.from({ length: 8 }, (_, i) => ({
        id: i + 1,
        status: "delivered",
        delay_ms: 0,
        size_bytes: 1500,
      }));
      setPacketsFlight({ path: out.path, packets: demoPackets, tickMs: 1400 });
      toast.success(`Path ${out.path.join(" → ")} · cost ${out.cost}`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || e.message);
    } finally {
      setRunning(false);
    }
  };

  const runPackets = async () => {
    try {
      setRunning(true);
      const out = await simulatePackets({
        nodes,
        edges,
        source,
        target,
        algorithm,
        packet_count: 20,
        loss_rate: lossRate,
        congestion: 0.2,
        protocol,
      });
      setActivePath(out.path);
      setPacketSummary(out.summary);
      setPacketsFlight({ path: out.path, packets: out.packets, tickMs: 1400 });
      toast.success(`${out.summary.delivered}/${out.summary.packet_count} packets delivered`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || e.message);
    } finally {
      setRunning(false);
    }
  };

  // simplified KPI strip — 4 items only
  const kpis = pathInfo
    ? [
      { label: "Hops", value: String(pathInfo.path_metrics?.hops ?? 0) },
      { label: "Total cost", value: String(pathInfo.cost ?? "—") },
      {
        label: "Latency",
        value: `${(pathInfo.path_metrics?.latency_ms ?? 0).toFixed(1)} ms`,
      },
      {
        label: "Exec time",
        value: `${pathInfo.execution_time_ms.toFixed(2)} ms`,
      },
    ]
    : null;

  return (
    <div className="min-h-screen bg-secondary">
      <TopBar />

      <main className="mx-auto max-w-[1380px] px-4 py-8 lg:px-8">
        {/* Simple header */}
        <div className="mb-6">
          <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            Network Simulator
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Build a topology, run shortest-path algorithms, animate packets.
          </p>
        </div>

        <div className="flex flex-col border border-border bg-white lg:flex-row">
          {/* Left: graph + tabs */}
          <div className="flex-1">
            <Tabs defaultValue="simulator" className="w-full">
              <TabsList className="tab-row grid w-full grid-cols-3 rounded-none border-b border-border bg-white p-0">
                <TabsTrigger
                  data-testid="tab-simulator"
                  value="simulator"
                  className="rounded-none data-[state=active]:bg-secondary"
                >
                  Simulator
                </TabsTrigger>
                <TabsTrigger
                  data-testid="tab-comparison"
                  value="comparison"
                  className="rounded-none data-[state=active]:bg-secondary"
                >
                  Comparison
                </TabsTrigger>
                <TabsTrigger
                  data-testid="tab-metrics"
                  value="metrics"
                  className="rounded-none data-[state=active]:bg-secondary"
                >
                  Metrics
                </TabsTrigger>
              </TabsList>

              <TabsContent value="simulator" className="m-0 p-6">
                <NetworkGraph
                  nodes={nodes}
                  edges={edges}
                  source={source}
                  target={target}
                  activePath={activePath}
                  selectedNodeId={selectedNodeId}
                  selectedEdgeId={selectedEdgeId}
                  onNodeClick={handleNodeClick}
                  onEdgeClick={handleEdgeClick}
                  onCanvasClick={handleCanvasClick}
                  onNodeDrag={handleNodeDrag}
                  packetsFlight={packetsFlight}
                />

                {kpis && (
                  <div
                    className="mt-6 grid grid-cols-2 gap-0 border border-border md:grid-cols-4"
                    data-testid="kpi-strip"
                  >
                    {kpis.map((k, i) => (
                      <div
                        key={k.label}
                        className={`p-4 ${i < kpis.length - 1 ? "md:border-r md:border-border" : ""}`}
                      >
                        <div className="overline">{k.label}</div>
                        <div className="stat-value mt-1 truncate text-lg">{k.value}</div>
                      </div>
                    ))}
                  </div>
                )}

                {packetSummary && (
                  <div
                    className="mt-4 border border-border p-4"
                    data-testid="packet-summary"
                  >
                    <div className="overline mb-3">
                      Last packet run · {packetSummary.protocol.toUpperCase()}
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
                      <Metric label="Delivered" value={`${correct}/${packetSummary.packet_count}`} />
                      <Metric label="Lost" value={String(20 - correct)} />
                      <Metric label="Avg latency" value={`${packetSummary.avg_latency_ms} ms`} />
                      <Metric label="PDR" value={`${(packetSummary.packet_delivery_ratio * 100).toFixed(0)}%`} />
                    </div>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="comparison" className="m-0 p-6">
                <AlgorithmComparison nodes={nodes} edges={edges} source={source} target={target} />
              </TabsContent>

              <TabsContent value="metrics" className="m-0 p-6">
                <MetricsDashboard
                  nodes={nodes}
                  edges={edges}
                  source={source}
                  target={target}
                  algorithm={algorithm}
                  packetCount={20}
                  lossRate={lossRate}
                  congestion={0.2}
                  protocol={protocol}
                />
              </TabsContent>
            </Tabs>
          </div>

          <ControlPanel
            nodes={nodes}
            edges={edges}
            source={source}
            target={target}
            algorithm={algorithm}
            onSourceChange={setSource}
            onTargetChange={setTarget}
            onAlgorithmChange={setAlgorithm}
            onAddNode={addNode}
            onAddEdge={addEdge}
            onDeleteSelected={deleteSelected}
            onReset={resetNetwork}
            onRun={runPath}
            onRunPackets={runPackets}
            selectedNode={selectedNode}
            selectedEdge={selectedEdge}
            onUpdateEdge={updateEdge}
            running={running}
            lossRate={lossRate}
            onLossRateChange={setLossRate}
            protocol={protocol}
            onProtocolChange={setProtocol}
          />
        </div>
      </main>
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div>
      <div className="overline">{label}</div>
      <div className="stat-value mt-1 text-base">{value}</div>
    </div>
  );
}
