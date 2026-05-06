import { useState } from "react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Slider } from "../components/ui/slider";
import { Plus, Play, Trash2, RotateCcw, Zap } from "lucide-react";

const ALGOS = [
  { id: "dijkstra", label: "Dijkstra" },
  { id: "bellman_ford", label: "Bellman-Ford" },
  { id: "floyd_warshall", label: "Floyd-Warshall" },
  { id: "a_star", label: "A*" },
];

export default function ControlPanel({
  nodes,
  edges,
  source,
  target,
  algorithm,
  onSourceChange,
  onTargetChange,
  onAlgorithmChange,
  onAddNode,
  onAddEdge,
  onDeleteSelected,
  onReset,
  onRun,
  onRunPackets,
  selectedNode,
  selectedEdge,
  onUpdateEdge,
  running,
  lossRate,
  onLossRateChange,
  protocol,
  onProtocolChange,
}) {
  const [edgeFrom, setEdgeFrom] = useState("");
  const [edgeTo, setEdgeTo] = useState("");
  const [edgeCost, setEdgeCost] = useState(3);

  const canAddEdge =
    edgeFrom &&
    edgeTo &&
    edgeFrom !== edgeTo &&
    !edges.some(
      (e) =>
        (e.source === edgeFrom && e.target === edgeTo) ||
        (e.source === edgeTo && e.target === edgeFrom)
    );

  return (
    <aside
      data-testid="control-panel"
      className="flex w-full flex-col gap-6 border-border bg-white p-6 lg:w-[320px] lg:border-l lg:border-t-0"
    >
      {/* Run */}
      <section className="space-y-3">
        <div>
          <Label className="overline">Algorithm</Label>
          <Select value={algorithm} onValueChange={onAlgorithmChange}>
            <SelectTrigger data-testid="algorithm-select" className="mt-1.5 rounded-none">
              <SelectValue placeholder="Choose algorithm" />
            </SelectTrigger>
            <SelectContent>
              {ALGOS.map((a) => (
                <SelectItem key={a.id} value={a.id} data-testid={`algo-option-${a.id}`}>
                  {a.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="overline">Source</Label>
            <Select value={source} onValueChange={onSourceChange}>
              <SelectTrigger data-testid="source-node-select" className="mt-1.5 rounded-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {nodes.map((n) => (
                  <SelectItem key={n.id} value={n.id}>{n.label || n.id}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="overline">Destination</Label>
            <Select value={target} onValueChange={onTargetChange}>
              <SelectTrigger data-testid="target-node-select" className="mt-1.5 rounded-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {nodes.map((n) => (
                  <SelectItem key={n.id} value={n.id}>{n.label || n.id}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <Button
            data-testid="run-shortest-path-btn"
            onClick={onRun}
            disabled={running}
            className="w-full rounded-none"
          >
            <Play className="mr-1.5 h-4 w-4" />
            Compute path
          </Button>
          <Button
            data-testid="run-packets-btn"
            onClick={onRunPackets}
            disabled={running}
            variant="outline"
            className="w-full rounded-none border-border"
          >
            <Zap className="mr-1.5 h-4 w-4" />
            Animate packets
          </Button>
        </div>
      </section>

      {/* Packet sim */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="overline">Packet Loss</Label>
          <span className="stat-value text-xs">{(lossRate * 100).toFixed(0)}%</span>
        </div>
        <Slider
          data-testid="loss-rate-slider"
          value={[lossRate]}
          onValueChange={(v) => onLossRateChange(v[0])}
          min={0}
          max={0.5}
          step={0.01}
        />

        <div className="flex items-center justify-between pt-1">
          <Label className="overline">Protocol</Label>
          <div className="flex border border-border">
            <button
              data-testid="protocol-tcp-btn"
              onClick={() => onProtocolChange("tcp")}
              className={`px-3 py-1 font-mono text-xs uppercase tracking-widest transition-colors ${
                protocol === "tcp"
                  ? "bg-primary text-primary-foreground"
                  : "bg-white text-foreground hover:bg-secondary"
              }`}
            >
              TCP
            </button>
            <button
              data-testid="protocol-udp-btn"
              onClick={() => onProtocolChange("udp")}
              className={`px-3 py-1 font-mono text-xs uppercase tracking-widest transition-colors ${
                protocol === "udp"
                  ? "bg-primary text-primary-foreground"
                  : "bg-white text-foreground hover:bg-secondary"
              }`}
            >
              UDP
            </button>
          </div>
        </div>
      </section>

      {/* Topology */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="overline">Topology</Label>
          <span className="font-mono text-[11px] text-muted-foreground">
            {nodes.length}n · {edges.length}e
          </span>
        </div>

        <div className="flex gap-2">
          <Button
            data-testid="add-node-btn"
            onClick={onAddNode}
            variant="outline"
            size="sm"
            className="flex-1 rounded-none border-border"
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Node
          </Button>
          <Button
            data-testid="delete-selected-btn"
            onClick={onDeleteSelected}
            variant="outline"
            size="sm"
            disabled={!selectedNode && !selectedEdge}
            className="flex-1 rounded-none border-border"
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" />
            Delete
          </Button>
          <Button
            data-testid="reset-network-btn"
            onClick={onReset}
            variant="outline"
            size="sm"
            className="rounded-none border-border"
            title="Reset network"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Add edge: 2 selectors + cost */}
        <div className="grid grid-cols-3 gap-2">
          <Select value={edgeFrom} onValueChange={setEdgeFrom}>
            <SelectTrigger data-testid="edge-from-select" className="rounded-none">
              <SelectValue placeholder="From" />
            </SelectTrigger>
            <SelectContent>
              {nodes.map((n) => (
                <SelectItem key={n.id} value={n.id}>{n.id}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={edgeTo} onValueChange={setEdgeTo}>
            <SelectTrigger data-testid="edge-to-select" className="rounded-none">
              <SelectValue placeholder="To" />
            </SelectTrigger>
            <SelectContent>
              {nodes.map((n) => (
                <SelectItem key={n.id} value={n.id}>{n.id}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            data-testid="edge-cost-input"
            type="number"
            value={edgeCost}
            onChange={(e) => setEdgeCost(Number(e.target.value))}
            className="rounded-none"
            placeholder="Cost"
          />
        </div>
        <Button
          data-testid="add-edge-btn"
          onClick={() => {
            if (!canAddEdge) return;
            onAddEdge({
              source: edgeFrom,
              target: edgeTo,
              cost: edgeCost,
              bandwidth: 100,
              latency: 5,
            });
            setEdgeFrom("");
            setEdgeTo("");
          }}
          disabled={!canAddEdge}
          size="sm"
          variant="outline"
          className="w-full rounded-none border-border"
        >
          <Plus className="mr-1 h-3.5 w-3.5" />
          Add edge
        </Button>

        {selectedEdge && (
          <div className="border border-amber-400 bg-amber-50 p-3" data-testid="edge-editor">
            <div className="overline mb-1.5">Edit cost · {selectedEdge.source} ↔ {selectedEdge.target}</div>
            <Input
              data-testid="edit-edge-cost"
              type="number"
              value={selectedEdge.cost}
              onChange={(e) => onUpdateEdge({ ...selectedEdge, cost: Number(e.target.value) })}
              className="rounded-none"
            />
          </div>
        )}
      </section>
    </aside>
  );
}
