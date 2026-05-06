import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API });

export async function runShortestPath(payload) {
  const { data } = await api.post("/simulate/shortest-path", payload);
  return data;
}

export async function compareAlgorithms(payload) {
  const { data } = await api.post("/simulate/compare", payload);
  return data;
}

export async function simulateTCP(payload) {
  const { data } = await api.post("/simulate/tcp", payload);
  return data;
}

export async function simulateUDP(payload) {
  const { data } = await api.post("/simulate/udp", payload);
  return data;
}

export async function simulatePackets(payload) {
  const { data } = await api.post("/simulate/packets", payload);
  return data;
}

export async function simulateMetricsTimeseries(payload) {
  const { data } = await api.post("/simulate/metrics-timeseries", payload);
  return data;
}

export async function listAlgorithms() {
  const { data } = await api.get("/algorithms");
  return data;
}
