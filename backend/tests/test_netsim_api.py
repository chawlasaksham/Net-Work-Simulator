"""End-to-end backend tests for the NetSim Computer Network Simulation API."""
import uuid
import pytest


# --- Health & metadata ---
class TestHealth:
    def test_root(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/")
        assert r.status_code == 200
        d = r.json()
        assert d["service"] == "NetSim API"
        assert d["status"] == "ok"

    def test_algorithms(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/algorithms")
        assert r.status_code == 200
        ids = {a["id"] for a in r.json()["algorithms"]}
        assert ids == {"dijkstra", "bellman_ford", "floyd_warshall", "a_star"}


# --- Shortest path ---
class TestShortestPath:
    @pytest.mark.parametrize("algo", ["dijkstra", "bellman_ford", "floyd_warshall", "a_star"])
    def test_each_algo_known_graph(self, api_client, base_url, sample_topology, algo):
        payload = {**sample_topology, "source": "R1", "target": "R6", "algorithm": algo}
        r = api_client.post(f"{base_url}/api/simulate/shortest-path", json=payload)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["cost"] == 9, f"{algo}: expected cost 9, got {d['cost']}"
        assert d["path"][0] == "R1" and d["path"][-1] == "R6"
        assert isinstance(d["iterations"], list) and len(d["iterations"]) >= 1
        assert "execution_time_ms" in d
        assert "path_metrics" in d
        assert d["path_metrics"]["hops"] == len(d["path"]) - 1
        assert d["estimated_tx_duration_ms"] is not None
        assert d["estimated_tx_duration_ms"] > 0

    def test_dijkstra_optimal_path(self, api_client, base_url, sample_topology):
        payload = {**sample_topology, "source": "R1", "target": "R6", "algorithm": "dijkstra"}
        d = api_client.post(f"{base_url}/api/simulate/shortest-path", json=payload).json()
        assert d["path"] == ["R1", "R4", "R5", "R6"]

    def test_unknown_algorithm(self, api_client, base_url, sample_topology):
        payload = {**sample_topology, "source": "R1", "target": "R6", "algorithm": "foo"}
        r = api_client.post(f"{base_url}/api/simulate/shortest-path", json=payload)
        assert r.status_code == 400

    def test_invalid_source(self, api_client, base_url, sample_topology):
        payload = {**sample_topology, "source": "RX", "target": "R6", "algorithm": "dijkstra"}
        r = api_client.post(f"{base_url}/api/simulate/shortest-path", json=payload)
        assert r.status_code == 400


# --- Algorithm comparison ---
class TestCompare:
    def test_compare_all_4(self, api_client, base_url, sample_topology):
        payload = {**sample_topology, "source": "R1", "target": "R6"}
        r = api_client.post(f"{base_url}/api/simulate/compare", json=payload)
        assert r.status_code == 200
        d = r.json()
        assert set(d["results"].keys()) == {"dijkstra", "bellman_ford", "floyd_warshall", "a_star"}
        costs = {k: v["cost"] for k, v in d["results"].items()}
        assert all(c == 9 for c in costs.values()), f"Mismatch costs: {costs}"


# --- TCP & UDP ---
class TestProtocols:
    def test_tcp_handshake(self, api_client, base_url, sample_topology):
        payload = {**sample_topology, "source": "R1", "target": "R6", "algorithm": "dijkstra"}
        r = api_client.post(f"{base_url}/api/simulate/tcp", json=payload)
        assert r.status_code == 200
        d = r.json()
        assert d["protocol"] == "tcp"
        assert len(d["frames"]) == 3
        f1, f2, f3 = d["frames"]
        assert f1["name"] == "SYN" and f1["flags"] == ["SYN"]
        assert f2["name"] == "SYN-ACK" and set(f2["flags"]) == {"SYN", "ACK"}
        assert f3["name"] == "ACK" and f3["flags"] == ["ACK"]
        # seq/ack relationship
        assert f2["ack"] == f1["seq"] + 1
        assert f3["seq"] == f1["seq"] + 1
        assert f3["ack"] == f2["seq"] + 1

    def test_udp_datagrams(self, api_client, base_url, sample_topology):
        payload = {**sample_topology, "source": "R1", "target": "R6", "algorithm": "dijkstra"}
        r = api_client.post(f"{base_url}/api/simulate/udp", json=payload)
        assert r.status_code == 200
        d = r.json()
        assert d["protocol"] == "udp"
        assert len(d["frames"]) >= 1
        for f in d["frames"]:
            assert "UDP" in f["flags"]


# --- Packet simulation ---
class TestPackets:
    def test_packets_tcp_no_loss_due_to_retx(self, api_client, base_url, sample_topology):
        payload = {**sample_topology, "source": "R1", "target": "R6",
                   "algorithm": "dijkstra", "packet_count": 30,
                   "loss_rate": 0.5, "congestion": 0.2, "protocol": "tcp"}
        r = api_client.post(f"{base_url}/api/simulate/packets", json=payload)
        assert r.status_code == 200
        d = r.json()
        s = d["summary"]
        assert s["protocol"] == "tcp"
        assert s["packet_count"] == 30
        assert s["delivered"] + s["lost"] == 30
        # TCP retransmits → no losses
        assert s["lost"] == 0
        assert 0.99 <= s["packet_delivery_ratio"] <= 1.0
        assert s["throughput_mbps"] >= 0

    def test_packets_udp_can_lose(self, api_client, base_url, sample_topology):
        payload = {**sample_topology, "source": "R1", "target": "R6",
                   "algorithm": "dijkstra", "packet_count": 100,
                   "loss_rate": 0.5, "congestion": 0.0, "protocol": "udp"}
        r = api_client.post(f"{base_url}/api/simulate/packets", json=payload)
        assert r.status_code == 200
        s = r.json()["summary"]
        # With 50% loss over 100 packets, lost should be > 0 with overwhelming probability
        assert s["lost"] > 0
        assert s["delivered"] + s["lost"] == 100


# --- Metrics time series ---
class TestMetricsTS:
    def test_timeseries(self, api_client, base_url, sample_topology):
        payload = {**sample_topology, "source": "R1", "target": "R6",
                   "algorithm": "dijkstra", "packet_count": 15,
                   "loss_rate": 0.05, "congestion": 0.1, "protocol": "tcp"}
        r = api_client.post(f"{base_url}/api/simulate/metrics-timeseries", json=payload)
        assert r.status_code == 200
        d = r.json()
        assert len(d["series"]) == 15
        for pt in d["series"]:
            for k in ["t", "latency_ms", "throughput_mbps", "pdr", "sent", "delivered", "lost"]:
                assert k in pt


# --- Saved networks CRUD ---
class TestNetworksCRUD:
    def test_full_crud(self, api_client, base_url, sample_topology):
        name = f"TEST_net_{uuid.uuid4().hex[:8]}"
        # CREATE
        cr = api_client.post(f"{base_url}/api/networks",
                             json={"name": name, **sample_topology})
        assert cr.status_code == 200, cr.text
        created = cr.json()
        assert created["name"] == name
        assert "id" in created
        nid = created["id"]
        # LIST
        lr = api_client.get(f"{base_url}/api/networks")
        assert lr.status_code == 200
        assert any(d["id"] == nid for d in lr.json())
        # GET
        gr = api_client.get(f"{base_url}/api/networks/{nid}")
        assert gr.status_code == 200
        assert gr.json()["name"] == name
        assert "_id" not in gr.json()
        # DELETE
        dr = api_client.delete(f"{base_url}/api/networks/{nid}")
        assert dr.status_code == 200
        assert dr.json()["deleted"] == 1
        # GET after delete
        gr2 = api_client.get(f"{base_url}/api/networks/{nid}")
        assert gr2.status_code == 404
