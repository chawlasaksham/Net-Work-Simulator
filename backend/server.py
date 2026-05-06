from __future__ import annotations

import logging
import os
import random
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict
from starlette.middleware.cors import CORSMiddleware

from algorithms import ALGORITHMS, compute_path_metrics, run_algorithm

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

app = FastAPI(title="NetSim — Computer Network Simulation API")
api_router = APIRouter(prefix="/api")


# ------------------------- Models -------------------------


class Node(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    label: str | None = None
    x: float = 0.0
    y: float = 0.0


class Edge(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    source: str
    target: str
    cost: float = 1.0
    bandwidth: float = 100.0  # Mbps
    latency: float = 5.0  # ms


class ShortestPathRequest(BaseModel):
    nodes: list[Node]
    edges: list[Edge]
    source: str
    target: str
    algorithm: str = "dijkstra"


class CompareRequest(BaseModel):
    nodes: list[Node]
    edges: list[Edge]
    source: str
    target: str


class PacketSimRequest(BaseModel):
    nodes: list[Node]
    edges: list[Edge]
    source: str
    target: str
    algorithm: str = "dijkstra"
    packet_count: int = 10
    packet_size_bytes: int = 1500
    loss_rate: float = 0.02  # 0..1
    congestion: float = 0.0  # 0..1 (adds delay)
    protocol: str = "tcp"  # tcp or udp


# ------------------------- Helpers -------------------------


def _dict_nodes(nodes: list[Node]) -> list[dict]:
    return [n.model_dump() for n in nodes]


def _dict_edges(edges: list[Edge]) -> list[dict]:
    return [e.model_dump() for e in edges]


# ------------------------- Routes -------------------------


@api_router.get("/")
async def root():
    return {"service": "NetSim API", "status": "ok"}


@api_router.get("/algorithms")
async def list_algorithms():
    return {
        "algorithms": [
            {
                "id": "dijkstra",
                "name": "Dijkstra",
                "complexity": "O((V + E) log V)",
                "description": "Greedy, non-negative weights. Best all-around shortest path.",
            },
            {
                "id": "bellman_ford",
                "name": "Bellman-Ford",
                "complexity": "O(V · E)",
                "description": "Handles negative weights; detects negative cycles.",
            },
            {
                "id": "floyd_warshall",
                "name": "Floyd-Warshall",
                "complexity": "O(V³)",
                "description": "All-pairs shortest paths via dynamic programming.",
            },
            {
                "id": "a_star",
                "name": "A*",
                "complexity": "O(E log V)",
                "description": "Heuristic-guided search using Euclidean distance.",
            },
        ]
    }


@api_router.post("/simulate/shortest-path")
async def simulate_shortest_path(req: ShortestPathRequest):
    if req.algorithm not in ALGORITHMS:
        raise HTTPException(400, f"Unknown algorithm: {req.algorithm}")
    node_ids = {n.id for n in req.nodes}
    if req.source not in node_ids or req.target not in node_ids:
        raise HTTPException(400, "source/target must be existing node ids")
    result = run_algorithm(
        req.algorithm,
        _dict_nodes(req.nodes),
        _dict_edges(req.edges),
        req.source,
        req.target,
    )
    metrics = compute_path_metrics(result["path"], _dict_edges(req.edges))
    result["path_metrics"] = metrics
    bw = metrics["min_bandwidth_mbps"]
    if bw > 0:
        tx_time_ms = (8.0 / bw) * 1000.0 + metrics["latency_ms"]
    else:
        tx_time_ms = None
    result["estimated_tx_duration_ms"] = (
        round(tx_time_ms, 2) if tx_time_ms is not None else None
    )
    return result


@api_router.post("/simulate/compare")
async def simulate_compare(req: CompareRequest):
    nodes = _dict_nodes(req.nodes)
    edges = _dict_edges(req.edges)
    out: dict[str, Any] = {}
    for name in ALGORITHMS:
        r = run_algorithm(name, nodes, edges, req.source, req.target)
        r["path_metrics"] = compute_path_metrics(r["path"], edges)
        out[name] = r
    return {"results": out, "source": req.source, "target": req.target}


@api_router.post("/simulate/tcp")
async def simulate_tcp(req: ShortestPathRequest):
    result = run_algorithm(
        req.algorithm,
        _dict_nodes(req.nodes),
        _dict_edges(req.edges),
        req.source,
        req.target,
    )
    path = result["path"]
    if len(path) < 2:
        raise HTTPException(400, "No path between source and target")
    src, dst = path[0], path[-1]
    seq_client = random.randint(1000, 99999)
    seq_server = random.randint(1000, 99999)
    frames = [
        {
            "step": 1,
            "name": "SYN",
            "from": src,
            "to": dst,
            "flags": ["SYN"],
            "seq": seq_client,
            "ack": 0,
            "description": "Client initiates connection by sending SYN with initial sequence number.",
        },
        {
            "step": 2,
            "name": "SYN-ACK",
            "from": dst,
            "to": src,
            "flags": ["SYN", "ACK"],
            "seq": seq_server,
            "ack": seq_client + 1,
            "description": "Server responds with SYN-ACK acknowledging the client's sequence.",
        },
        {
            "step": 3,
            "name": "ACK",
            "from": src,
            "to": dst,
            "flags": ["ACK"],
            "seq": seq_client + 1,
            "ack": seq_server + 1,
            "description": "Client acknowledges server's sequence — connection established.",
        },
    ]
    return {"protocol": "tcp", "path": path, "frames": frames}


@api_router.post("/simulate/udp")
async def simulate_udp(req: ShortestPathRequest):
    result = run_algorithm(
        req.algorithm,
        _dict_nodes(req.nodes),
        _dict_edges(req.edges),
        req.source,
        req.target,
    )
    path = result["path"]
    if len(path) < 2:
        raise HTTPException(400, "No path between source and target")
    src, dst = path[0], path[-1]
    frames = [
        {
            "step": 1,
            "name": f"DATAGRAM {i + 1}",
            "from": src,
            "to": dst,
            "flags": ["UDP"],
            "description": "Connectionless datagram — no handshake, no ACK.",
        }
        for i in range(3)
    ]
    return {"protocol": "udp", "path": path, "frames": frames}


@api_router.post("/simulate/packets")
async def simulate_packets(req: PacketSimRequest):
    result = run_algorithm(
        req.algorithm,
        _dict_nodes(req.nodes),
        _dict_edges(req.edges),
        req.source,
        req.target,
    )
    path: list[str] = result["path"]
    if len(path) < 2:
        raise HTTPException(400, "No path between source and target")

    metrics = compute_path_metrics(path, _dict_edges(req.edges))
    base_latency = metrics["latency_ms"]
    congestion_factor = 1.0 + max(0.0, min(1.0, req.congestion)) * 2.5
    loss_rate = max(0.0, min(1.0, req.loss_rate))

    packets = []
    delivered = 0
    lost = 0
    total_latency = 0.0
    for i in range(req.packet_count):
        jitter = random.uniform(-0.2, 0.3) * base_latency
        delay_ms = max(0.0, base_latency * congestion_factor + jitter)
        is_lost = random.random() < loss_rate
        status = "lost" if is_lost else "delivered"
        if req.protocol == "tcp" and is_lost:
            status = "retransmitted"
            delay_ms += base_latency
            is_lost = False
        packets.append(
            {
                "id": i + 1,
                "status": status,
                "delay_ms": round(delay_ms, 2),
                "size_bytes": req.packet_size_bytes,
            }
        )
        if is_lost:
            lost += 1
        else:
            delivered += 1
            total_latency += delay_ms

    total_seconds = (total_latency / 1000.0) if delivered else 0.0
    throughput_mbps = 0.0
    if total_seconds > 0:
        bits = delivered * req.packet_size_bytes * 8
        throughput_mbps = (bits / total_seconds) / 1_000_000.0
    pdr = (delivered / req.packet_count) if req.packet_count else 0.0
    avg_latency = (total_latency / delivered) if delivered else 0.0

    return {
        "path": path,
        "packets": packets,
        "summary": {
            "delivered": delivered,
            "lost": lost,
            "packet_count": req.packet_count,
            "packet_delivery_ratio": round(pdr, 4),
            "avg_latency_ms": round(avg_latency, 2),
            "throughput_mbps": round(throughput_mbps, 3),
            "min_bandwidth_mbps": metrics["min_bandwidth_mbps"],
            "hops": metrics["hops"],
            "protocol": req.protocol,
        },
    }


@api_router.post("/simulate/metrics-timeseries")
async def simulate_metrics_timeseries(req: PacketSimRequest):
    result = run_algorithm(
        req.algorithm,
        _dict_nodes(req.nodes),
        _dict_edges(req.edges),
        req.source,
        req.target,
    )
    path = result["path"]
    if len(path) < 2:
        raise HTTPException(400, "No path between source and target")
    metrics = compute_path_metrics(path, _dict_edges(req.edges))
    base_latency = metrics["latency_ms"] or 5.0
    min_bw = metrics["min_bandwidth_mbps"] or 10.0
    congestion_factor = 1.0 + max(0.0, min(1.0, req.congestion)) * 2.5
    loss_rate = max(0.0, min(1.0, req.loss_rate))

    series = []
    cum_delivered = 0
    cum_sent = 0
    for t in range(req.packet_count):
        sent = random.randint(3, 8)
        lost = sum(1 for _ in range(sent) if random.random() < loss_rate)
        delivered = sent - lost
        if req.protocol == "tcp":
            delivered = sent
            lost = 0
        cum_delivered += delivered
        cum_sent += sent
        latency = base_latency * congestion_factor + random.uniform(-1.0, 2.0)
        throughput = min_bw * (delivered / max(1, sent)) * random.uniform(0.85, 1.0)
        series.append(
            {
                "t": t,
                "latency_ms": round(max(0.1, latency), 2),
                "throughput_mbps": round(max(0.0, throughput), 3),
                "pdr": round(cum_delivered / max(1, cum_sent), 4),
                "sent": sent,
                "delivered": delivered,
                "lost": lost,
            }
        )

    return {"series": series, "path": path}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)
