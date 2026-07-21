export class UniqueIndex {
  private map = new Map<string, string>();

  insert(field: string, value: string): void {
    if (this.map.has(value)) {
      throw new Error(`Unique constraint violation: "${value}" already exists for field "${field}"`);
    }
    this.map.set(value, field);
  }

  remove(value: string): boolean {
    return this.map.delete(value);
  }

  lookup(value: string): string | undefined {
    return this.map.get(value);
  }

  has(value: string): boolean {
    return this.map.has(value);
  }

  size(): number { return this.map.size; }
  clear(): void { this.map.clear(); }
}
