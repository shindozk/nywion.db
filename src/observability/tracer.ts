export interface Span {
  id: string;
  name: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  tags: Record<string, unknown>;
  parent?: string;
}

export class Tracer {
  private spans = new Map<string, Span>();
  private activeId: string | null = null;

  start(name: string, tags: Record<string, unknown> = {}): string {
    const id = `span_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.spans.set(id, {
      id,
      name,
      startTime: Date.now(),
      tags,
      parent: this.activeId ?? undefined,
    });
    this.activeId = id;
    return id;
  }

  end(id: string, tags?: Record<string, unknown>): void {
    const span = this.spans.get(id);
    if (!span) return;
    span.endTime = Date.now();
    span.duration = span.endTime - span.startTime;
    if (tags) Object.assign(span.tags, tags);
    if (this.activeId === id) {
      this.activeId = span.parent ?? null;
    }
  }

  span<T>(name: string, fn: () => T, tags?: Record<string, unknown>): T {
    const id = this.start(name, tags);
    try {
      const result = fn();
      this.end(id);
      return result;
    } catch (err) {
      this.end(id, { error: (err as Error).message });
      throw err;
    }
  }

  async spanAsync<T>(name: string, fn: () => Promise<T>, tags?: Record<string, unknown>): Promise<T> {
    const id = this.start(name, tags);
    try {
      const result = await fn();
      this.end(id);
      return result;
    } catch (err) {
      this.end(id, { error: (err as Error).message });
      throw err;
    }
  }

  getSpan(id: string): Span | undefined {
    return this.spans.get(id);
  }

  getSpans(): Span[] {
    return [...this.spans.values()];
  }

  reset(): void {
    this.spans.clear();
    this.activeId = null;
  }
}
