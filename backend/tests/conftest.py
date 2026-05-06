import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://network-algo-hub.preview.emergentagent.com").rstrip("/")


# Default 6-node sample graph used across all tests
SAMPLE_NODES = [
    {"id": "R1", "label": "R1", "x": 100, "y": 100},
    {"id": "R2", "label": "R2", "x": 250, "y": 80},
    {"id": "R3", "label": "R3", "x": 400, "y": 120},
    {"id": "R4", "label": "R4", "x": 200, "y": 250},
    {"id": "R5", "label": "R5", "x": 380, "y": 280},
    {"id": "R6", "label": "R6", "x": 540, "y": 220},
]

SAMPLE_EDGES = [
    {"id": "e1", "source": "R1", "target": "R2", "cost": 4, "bandwidth": 100, "latency": 5},
    {"id": "e2", "source": "R1", "target": "R4", "cost": 2, "bandwidth": 100, "latency": 5},
    {"id": "e3", "source": "R2", "target": "R3", "cost": 3, "bandwidth": 100, "latency": 5},
    {"id": "e4", "source": "R2", "target": "R4", "cost": 6, "bandwidth": 100, "latency": 5},
    {"id": "e5", "source": "R3", "target": "R5", "cost": 2, "bandwidth": 100, "latency": 5},
    {"id": "e6", "source": "R3", "target": "R6", "cost": 5, "bandwidth": 100, "latency": 5},
    {"id": "e7", "source": "R4", "target": "R5", "cost": 4, "bandwidth": 100, "latency": 5},
    {"id": "e8", "source": "R5", "target": "R6", "cost": 3, "bandwidth": 100, "latency": 5},
]


@pytest.fixture
def base_url():
    return BASE_URL


@pytest.fixture
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture
def sample_topology():
    return {"nodes": SAMPLE_NODES, "edges": SAMPLE_EDGES}
