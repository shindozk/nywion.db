export class HashIndex {
  private map = new Map<string, Set<string>>();

  insert(key: string, recordKey: string): void {
    let set = this.map.get(key);
    if (!set) {
      set = new Set();
      this.map.set(key, set);
    }
    set.add(recordKey);
  }

  remove(key: string, recordKey: string): boolean {
    const set = this.map.get(key);
    if (!set) return false;
    const result = set.delete(recordKey);
    if (set.size === 0) this.map.delete(key);
    return result;
  }

  lookup(key: string): string[] {
    const set = this.map.get(key);
    return set ? [...set] : [];
  }

  has(key: string): boolean {
    const set = this.map.get(key);
    return set !== undefined && set.size > 0;
  }

  size(): number { return this.map.size; }

  keys(): string[] { return [...this.map.keys()]; }

  clear(): void { this.map.clear(); }
}
