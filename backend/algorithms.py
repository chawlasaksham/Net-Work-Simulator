"""Shortest-path algorithms with step-by-step iteration traces.

Each algorithm returns:
    {
        "path": [node_ids],
        "cost": float,
        "iterations": [ ... step traces ... ],
        "visited_order": [node_ids],
        "execution_time_ms": float,
        "complexity": str,
    }
"""
from __future__ import annotations

import heapq
import math
import time
from collections import defaultdict
from typing import Any


def _build_adj(nodes: list[dict], edges: list[dict]) -> dict[str, list[tuple[str, float, dict]]]:
    adj: dict[str, list[tuple[str, float, dict]]] = defaultdict(list)
    for n in nodes:
        adj[n["id"]] = []
    for e in edges:
        # undirected graph
        adj[e["source"]].append((e["target"], float(e["cost"]), e))
        adj[e["target"]].append((e["source"], float(e["cost"]), e))
    return adj


def _reconstruct(prev: dict[str, str | None], source: str, target: str) -> list[str]:
    if target not in prev and source != target:
        return []
    path: list[str] = []
    cur: str | None = target
    while cur is not None:
        path.append(cur)
        if cur == source:
            break
        cur = prev.get(cur)
    if not path or path[-1] != source:
        return []
    path.reverse()
    return path


def dijkstra(nodes: list[dict], edges: list[dict], source: str, target: str) -> dict[str, Any]:
    t0 = time.perf_counter()
    adj = _build_adj(nodes, edges)
    dist: dict[str, float] = {n["id"]: math.inf for n in nodes}
    prev: dict[str, str | None] = {n["id"]: None for n in nodes}
    dist[source] = 0.0
    pq: list[tuple[float, str]] = [(0.0, source)]
    visited: set[str] = set()
    visited_order: list[str] = []
    iterations: list[dict[str, Any]] = []

    while pq:
        d, u = heapq.heappop(pq)
        if u in visited:
            continue
        visited.add(u)
        visited_order.append(u)
        step_updates: list[dict[str, Any]] = []
        for v, w, _e in adj[u]:
            if v in visited:
                continue
            nd = d + w
            if nd < dist[v]:
                dist[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))
                step_updates.append({"from": u, "to": v, "new_dist": nd})
        iterations.append(
            {
                "step": len(iterations) + 1,
                "current": u,
                "current_dist": d,
                "updates": step_updates,
                "distances": {k: (None if v == math.inf else v) for k, v in dist.items()},
            }
        )
        if u == target:
            break

    path = _reconstruct(prev, source, target)
    cost = dist[target] if dist[target] != math.inf else None
    return {
        "algorithm": "dijkstra",
        "path": path,
        "cost": cost,
        "iterations": iterations,
        "visited_order": visited_order,
        "execution_time_ms": (time.perf_counter() - t0) * 1000.0,
        "complexity": "O((V + E) log V)",
    }


def bellman_ford(nodes: list[dict], edges: list[dict], source: str, target: str) -> dict[str, Any]:
    t0 = time.perf_counter()
    dist: dict[str, float] = {n["id"]: math.inf for n in nodes}
    prev: dict[str, str | None] = {n["id"]: None for n in nodes}
    dist[source] = 0.0
    iterations: list[dict[str, Any]] = []

    # undirected -> duplicate edges in both directions
    directed_edges = []
    for e in edges:
        directed_edges.append((e["source"], e["target"], float(e["cost"])))
        directed_edges.append((e["target"], e["source"], float(e["cost"])))

    v_count = len(nodes)
    for i in range(v_count - 1):
        updated = False
        step_updates: list[dict[str, Any]] = []
        for u, v, w in directed_edges:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                prev[v] = u
                updated = True
                step_updates.append({"from": u, "to": v, "new_dist": dist[v]})
        iterations.append(
            {
                "step": i + 1,
                "updated": updated,
                "updates": step_updates,
                "distances": {k: (None if val == math.inf else val) for k, val in dist.items()},
            }
        )
        if not updated:
            break

    path = _reconstruct(prev, source, target)
    cost = dist[target] if dist[target] != math.inf else None
    return {
        "algorithm": "bellman_ford",
        "path": path,
        "cost": cost,
        "iterations": iterations,
        "visited_order": [n["id"] for n in nodes],
        "execution_time_ms": (time.perf_counter() - t0) * 1000.0,
        "complexity": "O(V · E)",
    }


def floyd_warshall(nodes: list[dict], edges: list[dict], source: str, target: str) -> dict[str, Any]:
    t0 = time.perf_counter()
    ids = [n["id"] for n in nodes]
    idx = {nid: i for i, nid in enumerate(ids)}
    n = len(ids)
    INF = math.inf
    dist = [[INF] * n for _ in range(n)]
    nxt: list[list[int | None]] = [[None] * n for _ in range(n)]
    for i in range(n):
        dist[i][i] = 0.0
    for e in edges:
        i, j = idx[e["source"]], idx[e["target"]]
        w = float(e["cost"])
        if w < dist[i][j]:
            dist[i][j] = w
            dist[j][i] = w
            nxt[i][j] = j
            nxt[j][i] = i

    iterations: list[dict[str, Any]] = []
    for k in range(n):
        updates: list[dict[str, Any]] = []
        for i in range(n):
            for j in range(n):
                if dist[i][k] + dist[k][j] < dist[i][j]:
                    dist[i][j] = dist[i][k] + dist[k][j]
                    nxt[i][j] = nxt[i][k]
                    updates.append({"via": ids[k], "from": ids[i], "to": ids[j], "new_dist": dist[i][j]})
        iterations.append(
            {
                "step": k + 1,
                "intermediate": ids[k],
                "updates": updates[:30],  # cap trace size
                "update_count": len(updates),
            }
        )

    # reconstruct path
    s, t = idx[source], idx[target]
    if nxt[s][t] is None and s != t:
        path: list[str] = []
    else:
        path = [ids[s]]
        cur = s
        guard = 0
        while cur != t and guard < n + 1:
            nx = nxt[cur][t]
            if nx is None:
                path = []
                break
            path.append(ids[nx])
            cur = nx
            guard += 1

    cost = dist[s][t] if dist[s][t] != INF else None
    return {
        "algorithm": "floyd_warshall",
        "path": path,
        "cost": cost,
        "iterations": iterations,
        "visited_order": ids,
        "execution_time_ms": (time.perf_counter() - t0) * 1000.0,
        "complexity": "O(V³)",
    }


def a_star(nodes: list[dict], edges: list[dict], source: str, target: str) -> dict[str, Any]:
    t0 = time.perf_counter()
    adj = _build_adj(nodes, edges)
    coords = {n["id"]: (float(n.get("x", 0.0)), float(n.get("y", 0.0))) for n in nodes}

    def h(nid: str) -> float:
        if target not in coords or nid not in coords:
            return 0.0
        ax, ay = coords[nid]
        bx, by = coords[target]
        return math.hypot(ax - bx, ay - by) * 0.01  # scale heuristic

    g_score: dict[str, float] = {n["id"]: math.inf for n in nodes}
    g_score[source] = 0.0
    prev: dict[str, str | None] = {n["id"]: None for n in nodes}
    open_heap: list[tuple[float, str]] = [(h(source), source)]
    closed: set[str] = set()
    iterations: list[dict[str, Any]] = []
    visited_order: list[str] = []

    while open_heap:
        _f, u = heapq.heappop(open_heap)
        if u in closed:
            continue
        closed.add(u)
        visited_order.append(u)
        step_updates: list[dict[str, Any]] = []
        if u == target:
            iterations.append(
                {
                    "step": len(iterations) + 1,
                    "current": u,
                    "f": _f,
                    "g": g_score[u],
                    "h": h(u),
                    "updates": step_updates,
                    "target_reached": True,
                }
            )
            break
        for v, w, _e in adj[u]:
            if v in closed:
                continue
            tentative = g_score[u] + w
            if tentative < g_score[v]:
                g_score[v] = tentative
                prev[v] = u
                f = tentative + h(v)
                heapq.heappush(open_heap, (f, v))
                step_updates.append({"from": u, "to": v, "g": tentative, "f": f})
        iterations.append(
            {
                "step": len(iterations) + 1,
                "current": u,
                "f": _f,
                "g": g_score[u],
                "h": h(u),
                "updates": step_updates,
            }
        )

    path = _reconstruct(prev, source, target)
    cost = g_score[target] if g_score[target] != math.inf else None
    return {
        "algorithm": "a_star",
        "path": path,
        "cost": cost,
        "iterations": iterations,
        "visited_order": visited_order,
        "execution_time_ms": (time.perf_counter() - t0) * 1000.0,
        "complexity": "O(E log V) with heuristic",
    }


ALGORITHMS = {
    "dijkstra": dijkstra,
    "bellman_ford": bellman_ford,
    "floyd_warshall": floyd_warshall,
    "a_star": a_star,
}


def run_algorithm(name: str, nodes: list[dict], edges: list[dict], source: str, target: str) -> dict[str, Any]:
    fn = ALGORITHMS.get(name)
    if fn is None:
        raise ValueError(f"Unknown algorithm: {name}")
    return fn(nodes, edges, source, target)


def compute_path_metrics(path: list[str], edges: list[dict]) -> dict[str, float]:
    """Given a path of node ids, compute total latency (ms) and min bandwidth (Mbps)."""
    if len(path) < 2:
        return {"latency_ms": 0.0, "min_bandwidth_mbps": 0.0, "hops": 0}
    edge_map: dict[tuple[str, str], dict] = {}
    for e in edges:
        edge_map[(e["source"], e["target"])] = e
        edge_map[(e["target"], e["source"])] = e
    total_latency = 0.0
    min_bw = math.inf
    for a, b in zip(path, path[1:]):
        e = edge_map.get((a, b))
        if e is None:
            continue
        total_latency += float(e.get("latency", 0.0))
        bw = float(e.get("bandwidth", 0.0))
        if bw > 0:
            min_bw = min(min_bw, bw)
    if min_bw == math.inf:
        min_bw = 0.0
    return {
        "latency_ms": round(total_latency, 3),
        "min_bandwidth_mbps": round(min_bw, 3),
        "hops": len(path) - 1,
    }
