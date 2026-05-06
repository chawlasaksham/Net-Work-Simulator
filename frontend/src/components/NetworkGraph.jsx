import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";

/**
 * Interactive D3 network graph with:
 *  - draggable nodes
 *  - click-to-select source/target
 *  - click on edge to edit weight (handled by parent through onEdgeClick)
 *  - path highlighting
 *  - optional animated packets flowing along a path
 */
export default function NetworkGraph({
  nodes,
  edges,
  source,
  target,
  activePath = [],
  selectedNodeId,
  selectedEdgeId,
  onNodeClick,
  onEdgeClick,
  onCanvasClick,
  onNodeDrag,
  packetsFlight = null, // { path, packets: [{id, status, delay_ms}], tickMs }
  width = 860,
  height = 520,
}) {
  const svgRef = useRef(null);
  const [size, setSize] = useState({ width, height });
  const containerRef = useRef(null);

  // responsive width via ResizeObserver
  useEffect(() => {
    if (!containerRef.current) return;
    const el = containerRef.current;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      setSize((s) => ({ ...s, width: Math.max(520, w) }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pathEdgeSet = useMemo(() => {
    const set = new Set();
    for (let i = 0; i < activePath.length - 1; i++) {
      const a = activePath[i];
      const b = activePath[i + 1];
      set.add(`${a}|${b}`);
      set.add(`${b}|${a}`);
    }
    return set;
  }, [activePath]);

  const pathNodeSet = useMemo(() => new Set(activePath), [activePath]);

  const drawRef = useRef({ nodes, edges });
  drawRef.current = { nodes, edges };

  // --- draw graph ---
  useEffect(() => {
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const W = size.width;
    const H = size.height;

    // background clickable area
    svg
      .append("rect")
      .attr("width", W)
      .attr("height", H)
      .attr("fill", "transparent")
      .on("click", (event) => {
        if (event.target === event.currentTarget) onCanvasClick?.(event);
      });

    const linkG = svg.append("g").attr("class", "links");
    const nodeG = svg.append("g").attr("class", "nodes");
    const packetG = svg.append("g").attr("class", "packets");

    // draw edges
    const nodeById = new Map(nodes.map((n) => [n.id, n]));
    const edgeSel = linkG
      .selectAll("g.edge")
      .data(edges, (d) => d.id)
      .enter()
      .append("g")
      .attr("class", "edge")
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        event.stopPropagation();
        onEdgeClick?.(d);
      });

    edgeSel
      .append("line")
      .attr("class", (d) =>
        `net-link ${
          pathEdgeSet.has(`${d.source}|${d.target}`) ? "active-path" : ""
        } ${selectedEdgeId === d.id ? "selected" : ""}`
      )
      .attr("stroke", (d) =>
        selectedEdgeId === d.id ? "#f59e0b" : undefined
      )
      .attr("stroke-width", (d) => (selectedEdgeId === d.id ? 3 : undefined))
      .attr("x1", (d) => nodeById.get(d.source)?.x ?? 0)
      .attr("y1", (d) => nodeById.get(d.source)?.y ?? 0)
      .attr("x2", (d) => nodeById.get(d.target)?.x ?? 0)
      .attr("y2", (d) => nodeById.get(d.target)?.y ?? 0);

    // edge label
    edgeSel
      .append("rect")
      .attr("class", "edge-label-bg")
      .attr("fill", "#ffffff")
      .attr("stroke", "#e5e7eb")
      .attr("stroke-width", 1)
      .attr("width", 38)
      .attr("height", 16)
      .attr("x", (d) => {
        const a = nodeById.get(d.source);
        const b = nodeById.get(d.target);
        return ((a?.x ?? 0) + (b?.x ?? 0)) / 2 - 19;
      })
      .attr("y", (d) => {
        const a = nodeById.get(d.source);
        const b = nodeById.get(d.target);
        return ((a?.y ?? 0) + (b?.y ?? 0)) / 2 - 8;
      });

    edgeSel
      .append("text")
      .attr("class", "net-link-label")
      .attr("text-anchor", "middle")
      .attr("x", (d) => {
        const a = nodeById.get(d.source);
        const b = nodeById.get(d.target);
        return ((a?.x ?? 0) + (b?.x ?? 0)) / 2;
      })
      .attr("y", (d) => {
        const a = nodeById.get(d.source);
        const b = nodeById.get(d.target);
        return ((a?.y ?? 0) + (b?.y ?? 0)) / 2 + 4;
      })
      .text((d) => `w${d.cost}`);

    // drag behaviour
    const drag = d3
      .drag()
      .on("start", function () {
        d3.select(this).raise();
      })
      .on("drag", function (event, d) {
        d.x = Math.max(20, Math.min(W - 20, event.x));
        d.y = Math.max(20, Math.min(H - 20, event.y));
        d3.select(this).attr("transform", `translate(${d.x},${d.y})`);
        // update connected edges
        linkG
          .selectAll("line.net-link")
          .filter((e) => e.source === d.id || e.target === d.id)
          .attr("x1", (e) => nodeById.get(e.source)?.x ?? 0)
          .attr("y1", (e) => nodeById.get(e.source)?.y ?? 0)
          .attr("x2", (e) => nodeById.get(e.target)?.x ?? 0)
          .attr("y2", (e) => nodeById.get(e.target)?.y ?? 0);
        // update edge labels
        edgeSel
          .filter((e) => e.source === d.id || e.target === d.id)
          .select("text")
          .attr("x", (e) => {
            const a = nodeById.get(e.source);
            const b = nodeById.get(e.target);
            return ((a?.x ?? 0) + (b?.x ?? 0)) / 2;
          })
          .attr("y", (e) => {
            const a = nodeById.get(e.source);
            const b = nodeById.get(e.target);
            return ((a?.y ?? 0) + (b?.y ?? 0)) / 2 + 4;
          });
        edgeSel
          .filter((e) => e.source === d.id || e.target === d.id)
          .select("rect.edge-label-bg")
          .attr("x", (e) => {
            const a = nodeById.get(e.source);
            const b = nodeById.get(e.target);
            return ((a?.x ?? 0) + (b?.x ?? 0)) / 2 - 19;
          })
          .attr("y", (e) => {
            const a = nodeById.get(e.source);
            const b = nodeById.get(e.target);
            return ((a?.y ?? 0) + (b?.y ?? 0)) / 2 - 8;
          });
      })
      .on("end", function (event, d) {
        onNodeDrag?.(d.id, d.x, d.y);
      });

    const nodeSel = nodeG
      .selectAll("g.net-node")
      .data(nodes, (d) => d.id)
      .enter()
      .append("g")
      .attr(
        "class",
        (d) =>
          `net-node ${d.id === source ? "is-source" : ""} ${
            d.id === target ? "is-target" : ""
          } ${pathNodeSet.has(d.id) ? "on-path" : ""} ${
            selectedNodeId === d.id ? "selected" : ""
          }`
      )
      .attr("transform", (d) => `translate(${d.x},${d.y})`)
      .style("cursor", "grab")
      .call(drag)
      .on("click", (event, d) => {
        event.stopPropagation();
        onNodeClick?.(d);
      });

    nodeSel.append("circle").attr("r", 20);
    nodeSel
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "0.35em")
      .text((d) => d.label || d.id);

    // --- packet animation ---
    if (packetsFlight && packetsFlight.path && packetsFlight.path.length > 1) {
      const coords = packetsFlight.path
        .map((id) => nodeById.get(id))
        .filter(Boolean);
      const tickMs = packetsFlight.tickMs || 1400;
      const stagger = 180;
      const hopMs = tickMs / Math.max(1, coords.length - 1);

      const animatePacket = (p, i, isRetransmit) => {
        const isLost = p.status === "lost";
        const dropAt = isLost
          ? Math.floor(Math.random() * (coords.length - 1)) + 1
          : -1;
        const cls = isLost
          ? "packet lost"
          : p.status === "retransmitted"
          ? "packet retransmit"
          : "packet";
        const baseDelay = i * stagger + (isRetransmit ? hopMs * coords.length : 0);

        const packet = packetG
          .append("circle")
          .attr("class", cls)
          .attr("r", 6)
          .attr("cx", coords[0].x)
          .attr("cy", coords[0].y)
          .style("opacity", 0);

        packet.transition().delay(baseDelay).duration(80).style("opacity", 1);

        let t = packet.transition().delay(baseDelay);
        for (let k = 1; k < coords.length; k++) {
          t = t.transition().duration(hopMs).attr("cx", coords[k].x).attr("cy", coords[k].y);
          if (k === dropAt) {
            t.transition().duration(280).style("opacity", 0).attr("r", 12).remove();
            return { lost: true };
          }
        }
        t.transition().duration(220).style("opacity", 0).remove();
        return { lost: false };
      };

      packetsFlight.packets.forEach((p, i) => {
        animatePacket(p, i, false);
        // For TCP retransmissions: re-launch the same packet a moment later
        if (p.status === "retransmitted") {
          animatePacket({ ...p, status: "delivered" }, i, true);
        }
      });
    }
  }, [
    nodes,
    edges,
    source,
    target,
    pathEdgeSet,
    pathNodeSet,
    selectedNodeId,
    selectedEdgeId,
    size.width,
    size.height,
    onNodeClick,
    onEdgeClick,
    onCanvasClick,
    onNodeDrag,
    packetsFlight,
  ]);

  const handleAddNodeAt = useCallback(
    (event) => {
      if (!onCanvasClick) return;
      const pt = svgRef.current.getBoundingClientRect();
      onCanvasClick({
        ...event,
        offsetX: event.clientX - pt.left,
        offsetY: event.clientY - pt.top,
      });
    },
    [onCanvasClick]
  );

  return (
    <div
      ref={containerRef}
      className="grid-canvas relative w-full border border-border"
      data-testid="network-graph-container"
      onDoubleClick={handleAddNodeAt}
    >
      <svg
        ref={svgRef}
        width={size.width}
        height={size.height}
        className="block"
      />
      <div className="pointer-events-none absolute bottom-2 right-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        Double-click canvas to add node · Click edge/node to edit · Drag nodes to reposition
      </div>
    </div>
  );
}
