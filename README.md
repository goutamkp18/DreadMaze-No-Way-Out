# DREADMAZE – NO WAY OUT

> **Official Academic Title:** *DREADMAZE – Procedural Maze Generation and Intelligent Adversarial Pathfinding in a 3D Horror Survival Game Using Advanced Graph Algorithms.*  
> **Genre:** 3D Psychological Survival Horror  
> **Tagline:** *Every turn is a choice. Every sound is a warning.*  
> **Institution:** RV College of Engineering, Bengaluru  
> **Department:** Information Science and Engineering  
> **Course:** Advanced Algorithms (CS355TBB) — Experiential Learning (EL)  
> **Faculty Guide:** Prof. Kavitha S N  
> **Team Members:** Gangadhar (`1RV25IS401`), Nithish S (`1RV25IS406`), Nandan Poojari (`1RV25IS405`)

---

## 1. Project Overview

**DREADMAZE – NO WAY OUT** is a browser-based, 3D psychological survival horror game combined with an interactive **Algorithm Laboratory** and **Automated Academic Demonstration Mode**. Players awaken at midnight inside a cursed, procedurally generated Indian royal palace inspired by Rajasthani architecture. Every playthrough builds a unique, mathematically validated palace graph while original supernatural antagonists hunt the player using genuine real-time graph search and line-of-sight perception.

All core academic algorithms—**Randomized Kruskal's Algorithm with Disjoint Set Union (Union by Rank & Path Compression)**, **Binary Min-Heap Priority Queue**, **Breadth-First Search & State-Space BFS**, **Weighted Dijkstra's Algorithm**, **A\* Pathfinding**, and **Bitmask Dynamic Programming**—are implemented from scratch in pure TypeScript (`src/algorithms/`), completely decoupled from the 3D rendering engine.

---

## 2. Problem Statement

Traditional educational algorithm visualizers rely on static 2D grids that disconnect asymptotic theory from dynamic, real-time systems. Conversely, commercial games frequently use pre-authored navigation meshes or opaque third-party pathfinding libraries. This project bridges both domains by embedding verified, instrumented, from-scratch graph algorithms directly into a 60 FPS 3D survival horror simulation with live visualization (`V` key) and a four-part empirical Algorithm Laboratory.

---

## 3. Objectives

1. Generate guaranteed-connected, reproducible palace mazes on demand via **Randomized Kruskal's Algorithm** and **Disjoint Set Union** ($O(E \alpha(V))$).
2. Guarantee 100% solvable key-and-locked-door progression using **State-Space BFS** over `(cell, collectedKeysMask)`.
3. Implement an intelligent supernatural antagonist (**Rajkumari Chhaya** and palace spirits) using a 6-state FSM, grid raycasting line-of-sight, acoustic noise detection, and dynamic **A\*** path recalculation when doors open or close.
4. Provide **Dijkstra's Algorithm** for nonnegative weighted escape routing across cursed danger zones.
5. Optimize multi-key collection tours via **Bitmask Dynamic Programming** (`DP[visitedKeysMask][currentKey]`) and compare against a Nearest-Key Greedy baseline.
6. Build an interactive **Algorithm Laboratory** (offloading heavy benchmarks to Web Workers) and a 3–4 minute **EL Auto-Demo Mode** for live academic evaluation.

---

## 4. System Architecture

```text
src/
├── algorithms/               # Pure TypeScript academic algorithms (engine-independent)
│   ├── prng.ts               # Deterministic Mulberry32 seeded PRNG + FNV-1a hash
│   ├── disjointSet.ts        # Union by Rank + Path Compression + step instrumentation
│   ├── priorityQueue.ts      # Binary Min-Heap Priority Queue
│   ├── gridGraph.ts          # Adjacency, door constraints, Manhattan heuristic, raycast LOS
│   ├── kruskal.ts            # Randomized Kruskal maze generator + room/key/door placement
│   ├── bfs.ts                # Unweighted BFS + Distance Map + State-Space BFS validator
│   ├── dijkstra.ts           # Weighted Dijkstra with Binary Min-Heap
│   ├── astar.ts              # A* (f(n) = g(n) + h(n)) with open/closed set snapshots
│   ├── keyOptimization.ts    # Bitmask DP DP[mask][lastKey] vs Nearest-Key Greedy
│   └── benchmark.ts          # Multi-seed, multi-size empirical benchmark runner
├── game/
│   ├── audio/                # Web Audio API procedural spatial sound synthesizer
│   ├── demo/                 # Scripted 3–4 min EL Academic Demonstration Director
│   ├── effects/              # Custom GLSL shaders & HorrorDirector random event engine
│   ├── enemies/              # GhostAI FSM + real-time A* pursuit & dynamic rerouting
│   ├── environment/          # Instanced Rajasthani palace architecture + Rapier colliders
│   ├── player/               # Rapier capsule controller, Pointer Lock, stamina, battery
│   ├── GameScene.tsx         # R3F Canvas, Physics, lighting, post-processing
│   └── liveState.ts          # High-frequency mutable state (prevents per-frame React renders)
├── laboratory/               # 4-Tab Interactive Algorithm Laboratory
│   ├── MazeGeneration/       # Lab 1: Kruskal + DSU step-by-step animation
│   ├── PathfindingComparison/# Lab 2: Side-by-side BFS vs Dijkstra vs A* + Recharts
│   ├── DynamicProgramming/   # Lab 3: Bitmask DP table, distance matrix, vs Greedy
│   └── ComplexityAnalysis/   # Lab 4: Theoretical vs Web Worker empirical scaling charts
├── workers/                  # Web Worker + client wrapper for non-blocking benchmarks
├── components/               # 3D Main Menu, HUD, Minimap, Pause, Settings, Results, V-Overlay
├── stores/                   # Zustand state + localStorage save/continue & leaderboards
└── tests/                    # Vitest automated unit & integration suite
```

---

## 5. Algorithm Explanations, Formulations & Pseudocode

### 5.1 Randomized Kruskal's Algorithm with DSU (`src/algorithms/kruskal.ts`, `disjointSet.ts`)

Each maze cell is modeled as vertex $v \in V$ ($|V| = R \times C$). Candidate passages between adjacent cells form undirected edges $E$. After a seeded Fisher-Yates shuffle, each edge $(u, v)$ is tested with `Find(u)` and `Find(v)`. Edges connecting distinct components are carved (`Union(u, v)`); edges within the same component are rejected (avoiding cycles in the spanning tree). Once $|V| - 1$ edges form a single connected component, a controlled loop ratio (`~8–9%`) of rejected edges is opened to create stealth flanking corridors.

```text
ALGORITHM RandomizedKruskalMaze(rows, cols, seed, loopRatio):
  V <- rows * cols
  dsu <- DisjointSet(V)
  edges <- Shuffle(AllGridNeighborEdges(rows, cols), SeededRNG(seed))
  rejected <- []
  FOR edge (u, v) IN edges:
    IF dsu.Find(u) != dsu.Find(v):
      dsu.Union(u, v)
      OpenPassage(u, v)
      IF dsu.components == 1: BREAK
    ELSE:
      rejected.append((u, v))
  FOR i <- 1 TO floor(|rejected| * loopRatio):
    OpenPassage(rejected[i])
```

- **Time Complexity:** $O(E \cdot \alpha(V))$ where $\alpha$ is the inverse Ackermann function.
- **Space Complexity:** $O(V + E)$.

---

### 5.2 Breadth-First Search & State-Space BFS (`src/algorithms/bfs.ts`)

Standard BFS guarantees minimum-step paths on unweighted graphs and validates full connectivity ($|\text{reachable}| = V$). To ensure locked doors never soft-lock key progression, `validateLockedDoorProgression` runs BFS over the augmented state space $(c, \text{mask}) \in V \times \{0 \dots 2^K - 1\}$, where $\text{mask}$ tracks collected keys.

- **Time Complexity:** $O(V + E)$ for unweighted BFS; $O((V + E) \cdot 2^K)$ for state-space validation.
- **Space Complexity:** $O(V)$ (or $O(V \cdot 2^K)$ for state-space validation).

---

### 5.3 Dijkstra's Algorithm (`src/algorithms/dijkstra.ts`)

Computes minimum-cost paths over nonnegative weights $w(u, v) \ge 1$ using a custom Binary Min-Heap. Cursed danger tiles inside the palace assign traversal penalties ($w \in [3, 6]$), allowing Dijkstra to balance corridor length against hazard cost.

$$d[v] = \min\big(d[v],\; d[u] + w(u, v)\big)$$

- **Time Complexity:** $O((V + E) \log V)$ with Binary Min-Heap.
- **Space Complexity:** $O(V)$.

---

### 5.4 A\* Pathfinding (`src/algorithms/astar.ts`)

Ghost pursuit and real-time player escape hints evaluate nodes using:

$$f(n) = g(n) + h(n)$$

where $g(n)$ is the accumulated traversal cost from start and $h(n) = |r_n - r_{\text{goal}}| + |c_n - c_{\text{goal}}|$ is the **Manhattan distance** heuristic. Since edge costs satisfy $w \ge 1$, $h(n)$ is both **admissible** ($h(n) \le h^*(n)$) and **consistent** ($h(u) \le w(u, v) + h(v)$), guaranteeing optimal paths while pruning explored states.

- **Time Complexity:** $O((V + E) \log V)$ worst case; significantly fewer node expansions in practice due to heuristic guidance.
- **Space Complexity:** $O(V)$.

---

### 5.5 Bitmask Dynamic Programming for Key Collection (`src/algorithms/keyOptimization.ts`)

Given start vertex $s$, $K$ keys $\{k_0, \dots, k_{K-1}\}$, and exit $t$, we precompute the pairwise shortest-path distance matrix $D$ via BFS/Dijkstra and solve the minimum-distance Travelling Key Tour:

$$\text{DP}[\text{mask} \mid 2^j][j] = \min_{i \in \text{mask}} \Big(\text{DP}[\text{mask}][i] + D[i][j]\Big)$$

$$\text{OptimalCost} = \min_{i \in \{0 \dots K-1\}} \Big(\text{DP}[2^K - 1][i] + D[i][\text{exit}]\Big)$$

- **Time Complexity:** $O(K^2 \cdot 2^K)$ (excluding pairwise shortest-path preprocessing).
- **Space Complexity:** $O(K \cdot 2^K)$.

---

## 6. Testing Methodology & Empirical Benchmark Results

Automated tests (`npm test`) verify Disjoint Set Union invariants, Binary Min-Heap ordering, spanning-tree edge counts ($V - 1$), 100% maze connectivity across seeds, locked-door solvability across all difficulty sizes ($15\times 15$ to $41\times 41$), BFS/Dijkstra/A\* optimality agreement, weighted Dijkstra vs A\* parity, dynamic door rerouting, wall-blocking line-of-sight, Bitmask DP optimality vs Greedy, and store persistence/gameplay state transitions.

### Actual Measured Benchmarks (Mean over Seeds `104729`, `224737`, `350377`)

Measured directly using `runEmpiricalBenchmarks` (`src/algorithms/benchmark.ts`, pure algorithm time separated from rendering):

| Grid | Vertices ($V$) | Edges ($E$) | Kruskal (ms) | BFS (ms) | Dijkstra (ms) | A\* (ms) | Bitmask DP (ms) | BFS Nodes | Dijkstra Nodes | A\* Nodes | Optimal Path Steps |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 15×15 | 225 | 420 | 0.0917 | 0.0254 | 0.1135 | 0.2638 | 0.1580 | 225 | 225 | 165 | 40 |
| 21×21 | 441 | 840 | 0.1610 | 0.0564 | 0.3801 | 0.1244 | 0.3564 | 441 | 441 | 290 | 46 |
| 31×31 | 961 | 1,860 | 0.5671 | 0.1128 | 0.3339 | 0.1908 | 0.8769 | 960 | 960 | 567 | 79 |
| 41×41 | 1,681 | 3,280 | 1.5428 | 0.3038 | 0.3779 | 0.4719 | 1.6084 | 1,680 | 1,681 | 1,155 | 96 |

**Observation:** Because the exit is positioned at the BFS-furthest cell, uninformed BFS and Dijkstra expand nearly $100\%$ of reachable vertices, whereas A\* reduces node expansions by **26.7% to 40.9%** across tested grid sizes while preserving identical shortest-path optimality.

---

## 7. Gameplay Controls

| Key / Input | Action |
|---|---|
| **W, A, S, D** | Move |
| **Mouse (Click Viewport)** | Look (Pointer Lock API) |
| **Shift** | Sprint (consumes stamina, emits loud footsteps) |
| **Ctrl / C** | Crouch (quieter movement) |
| **Space** | Jump |
| **E** | Interact (collect keys/items, open/close doors, hide in wardrobes, solve altars, unlock exit) |
| **F** | Toggle Flashlight |
| **R** | Replace Flashlight Battery |
| **Tab** | Open Inventory & Lore Notes |
| **M** | Toggle Minimap (Easy / Normal) |
| **H** | Activate Bitmask DP Escape Hint |
| **V** | Toggle Live Algorithm Visualization Mode |
| **Esc** | Pause & Save Game |

---

## 8. Installation & Deployment

### Local Development
```bash
npm install
npm run dev
```

### Verification Commands
```bash
npm test         # Run all 16 Vitest unit & gameplay tests
npm run typecheck
npm run build    # Production bundle in dist/
```

### Vercel Deployment
The repository includes `vercel.json` configured for SPA routing. Deploy directly by importing the repository in Vercel with:
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`

---

## 9. Known Limitations & Future Enhancements

- **Limitations:** WebGL post-processing and dynamic point lights can be demanding on integrated GPUs at `41×41` Ultra settings (mitigated via the **Low / Medium / High / Ultra** presets and instanced wall rendering). Browser Pointer Lock requires a user click inside the 3D viewport after dismissing menus.
- **Future Enhancements:** Multi-floor palace staircases with 3D vertical A\* graphs, Jump Point Search (JPS) comparison in Laboratory 2, and custom GLTF/KTX2 royal architecture packs.
