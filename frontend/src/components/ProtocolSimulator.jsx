import { useState } from "react";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { simulateTCP, simulateUDP } from "../lib/api";
import { Handshake, Send, Layers } from "lucide-react";
import { toast } from "sonner";

const OSI_LAYERS = [
  { n: 7, name: "Application", example: "HTTP · DNS · SMTP" },
  { n: 6, name: "Presentation", example: "TLS · Encoding" },
  { n: 5, name: "Session", example: "Session mgmt" },
  { n: 4, name: "Transport", example: "TCP · UDP", highlight: true },
  { n: 3, name: "Network", example: "IP · Routing", highlight: true },
  { n: 2, name: "Data Link", example: "Ethernet · MAC" },
  { n: 1, name: "Physical", example: "Cables · Signals" },
];

export default function ProtocolSimulator({ nodes, edges, source, target, algorithm }) {
  const [tcp, setTcp] = useState(null);
  const [udp, setUdp] = useState(null);
  const [loading, setLoading] = useState(null);

  const runTCP = async () => {
    try {
      setLoading("tcp");
      const out = await simulateTCP({ nodes, edges, source, target, algorithm });
      setTcp(out);
      setUdp(null);
    } catch (e) {
      toast.error(e?.response?.data?.detail || e.message);
    } finally {
      setLoading(null);
    }
  };

  const runUDP = async () => {
    try {
      setLoading("udp");
      const out = await simulateUDP({ nodes, edges, source, target, algorithm });
      setUdp(out);
      setTcp(null);
    } catch (e) {
      toast.error(e?.response?.data?.detail || e.message);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2" data-testid="protocol-simulator">
      {/* TCP / UDP */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="overline">Transport Layer</div>
            <h3 className="font-heading text-lg font-medium">TCP vs UDP</h3>
          </div>
          <div className="flex gap-2">
            <Button
              data-testid="run-tcp-btn"
              onClick={runTCP}
              disabled={loading !== null}
              className="rounded-none"
            >
              <Handshake className="mr-1 h-4 w-4" />
              TCP Handshake
            </Button>
            <Button
              data-testid="run-udp-btn"
              onClick={runUDP}
              disabled={loading !== null}
              variant="outline"
              className="rounded-none border-border"
            >
              <Send className="mr-1 h-4 w-4" />
              UDP datagrams
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-0 border border-border bg-white text-xs">
          <div className="border-r border-border p-3">
            <div className="overline mb-1">TCP</div>
            <ul className="space-y-1 text-muted-foreground">
              <li>Connection-oriented</li>
              <li>Reliable, in-order delivery</li>
              <li>Flow &amp; congestion control</li>
              <li>Slower, higher overhead</li>
            </ul>
          </div>
          <div className="p-3">
            <div className="overline mb-1">UDP</div>
            <ul className="space-y-1 text-muted-foreground">
              <li>Connectionless</li>
              <li>Best-effort, may lose packets</li>
              <li>No handshake, no ACK</li>
              <li>Fast, minimal overhead</li>
            </ul>
          </div>
        </div>

        {tcp && (
          <div className="border border-border bg-white p-4" data-testid="tcp-frames">
            <div className="overline mb-2">TCP 3-Way Handshake · path {tcp.path.join(" → ")}</div>
            <div className="space-y-2">
              {tcp.frames.map((f) => (
                <div
                  key={f.step}
                  className="flex items-start gap-3 border-l-2 border-primary bg-secondary p-3"
                  data-testid={`tcp-frame-${f.step}`}
                >
                  <Badge className="rounded-none bg-primary font-mono tracking-widest">
                    {f.name}
                  </Badge>
                  <div className="flex-1">
                    <div className="font-mono text-xs">
                      {f.from} → {f.to} · seq={f.seq} ack={f.ack} flags=[{f.flags.join(",")}]
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">{f.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {udp && (
          <div className="border border-border bg-white p-4" data-testid="udp-frames">
            <div className="overline mb-2">UDP Datagrams · path {udp.path.join(" → ")}</div>
            <div className="space-y-2">
              {udp.frames.map((f) => (
                <div
                  key={f.step}
                  className="flex items-start gap-3 border-l-2 border-emerald-500 bg-secondary p-3"
                  data-testid={`udp-frame-${f.step}`}
                >
                  <Badge className="rounded-none bg-emerald-600 font-mono tracking-widest">
                    {f.name}
                  </Badge>
                  <div className="flex-1">
                    <div className="font-mono text-xs">
                      {f.from} → {f.to} · flags=[{f.flags.join(",")}]
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">{f.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* OSI layers */}
      <div className="space-y-3">
        <div>
          <div className="overline">Model</div>
          <h3 className="font-heading text-lg font-medium flex items-center gap-2">
            <Layers className="h-4 w-4" /> OSI Reference Stack
          </h3>
        </div>
        <div className="border border-border bg-white">
          {OSI_LAYERS.map((l) => (
            <div
              key={l.n}
              data-testid={`osi-layer-${l.n}`}
              className={`flex items-center justify-between border-b border-border px-4 py-3 last:border-b-0 ${
                l.highlight ? "bg-accent/50" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="stat-value w-6 text-center text-sm text-muted-foreground">
                  L{l.n}
                </div>
                <div>
                  <div className="font-medium">{l.name}</div>
                  <div className="font-mono text-xs text-muted-foreground">
                    {l.example}
                  </div>
                </div>
              </div>
              {l.highlight && (
                <Badge variant="outline" className="rounded-none border-primary text-primary">
                  In-scope
                </Badge>
              )}
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          NetSim primarily simulates the Network (L3) and Transport (L4) layers —
          routing decisions and TCP/UDP protocol behaviour.
        </p>
      </div>
    </div>
  );
}
