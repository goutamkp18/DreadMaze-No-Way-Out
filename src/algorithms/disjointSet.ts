/**
 * Disjoint Set Union (Union-Find) data structure with
 * Path Compression and Union by Rank.
 * Amortized time complexity per operation: O(alpha(V)),
 * where alpha is the inverse Ackermann function.
 */
export class DisjointSet {
  private parent: Int32Array;
  private rank: Uint16Array;
  public components: number;
  public unionOperations = 0;
  public findOperations = 0;

  constructor(size: number) {
    this.parent = new Int32Array(size);
    this.rank = new Uint16Array(size);
    this.components = size;
    for (let i = 0; i < size; i++) {
      this.parent[i] = i;
      this.rank[i] = 0;
    }
  }

  /**
   * Iterative Find with full Path Compression (two-pass) to avoid stack overflow on large grids.
   */
  find(x: number): number {
    this.findOperations++;
    let root = x;
    while (this.parent[root] !== root) {
      root = this.parent[root];
    }
    let curr = x;
    while (curr !== root) {
      const next = this.parent[curr];
      this.parent[curr] = root;
      curr = next;
    }
    return root;
  }

  /**
   * Union by Rank. Returns true if a merge occurred, false if already in the same set.
   */
  union(a: number, b: number): { merged: boolean; rootA: number; rootB: number } {
    const rootA = this.find(a);
    const rootB = this.find(b);

    if (rootA === rootB) {
      return { merged: false, rootA, rootB };
    }

    this.unionOperations++;
    if (this.rank[rootA] < this.rank[rootB]) {
      this.parent[rootA] = rootB;
    } else if (this.rank[rootA] > this.rank[rootB]) {
      this.parent[rootB] = rootA;
    } else {
      this.parent[rootB] = rootA;
      this.rank[rootA]++;
    }

    this.components--;
    return { merged: true, rootA, rootB };
  }

  /**
   * Returns a snapshot array mapping each node index to its current set representative.
   */
  getComponentSnapshot(): number[] {
    const result = new Array<number>(this.parent.length);
    for (let i = 0; i < this.parent.length; i++) {
      let r = i;
      while (this.parent[r] !== r) {
        r = this.parent[r];
      }
      result[i] = r;
    }
    return result;
  }
}
