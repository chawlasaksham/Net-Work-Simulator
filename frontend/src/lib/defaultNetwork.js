// A default sample network that renders well in an 800x520 canvas
export const DEFAULT_NODES = [
  { id: "R1", label: "R1", x: 120, y: 120 },
  { id: "R2", label: "R2", x: 320, y: 80 },
  { id: "R3", label: "R3", x: 520, y: 140 },
  { id: "R4", label: "R4", x: 220, y: 280 },
  { id: "R5", label: "R5", x: 440, y: 300 },
  { id: "R6", label: "R6", x: 660, y: 260 },
];

export const DEFAULT_EDGES = [
  { id: "e1", source: "R1", target: "R2", cost: 4, bandwidth: 100, latency: 5 },
  { id: "e2", source: "R1", target: "R4", cost: 2, bandwidth: 50, latency: 8 },
  { id: "e3", source: "R2", target: "R3", cost: 3, bandwidth: 120, latency: 4 },
  { id: "e4", source: "R2", target: "R4", cost: 6, bandwidth: 80, latency: 6 },
  { id: "e5", source: "R3", target: "R5", cost: 2, bandwidth: 150, latency: 3 },
  { id: "e6", source: "R3", target: "R6", cost: 5, bandwidth: 60, latency: 9 },
  { id: "e7", source: "R4", target: "R5", cost: 4, bandwidth: 90, latency: 5 },
  { id: "e8", source: "R5", target: "R6", cost: 3, bandwidth: 110, latency: 4 },
];
