export interface MetricEntry {
  name: string;
  value: number;
  timestamp: number;
  tags?: Record<string, string>;
}

export class Metrics {
  private counters = new Map<string, number>();
  private gauges = new Map<string, number>();
  private histograms = new Map<string, number[]>();
  private entries: MetricEntry[] = [];

  counter(name: string, delta = 1, tags?: Record<string, string>): void {
    const current = this.counters.get(name) ?? 0;
    this.counters.set(name, current + delta);
    this.entries.push({ name, value: current + delta, timestamp: Date.now(), tags });
  }

  gauge(name: string, value: number, tags?: Record<string, string>): void {
    this.gauges.set(name, value);
    this.entries.push({ name, value, timestamp: Date.now(), tags });
  }

  histogram(name: string, value: number, tags?: Record<string, string>): void {
    const arr = this.histograms.get(name) ?? [];
    arr.push(value);
    this.histograms.set(name, arr);
    this.entries.push({ name, value, timestamp: Date.now(), tags });
  }

  getCounter(name: string): number {
    return this.counters.get(name) ?? 0;
  }

  getGauge(name: string): number | undefined {
    return this.gauges.get(name);
  }

  getHistogram(name: string): { min: number; max: number; avg: number; count: number } | undefined {
    const arr = this.histograms.get(name);
    if (!arr || arr.length === 0) return undefined;
    return {
      min: Math.min(...arr),
      max: Math.max(...arr),
      avg: arr.reduce((a, b) => a + b, 0) / arr.length,
      count: arr.length,
    };
  }

  snapshot(): { counters: Record<string, number>; gauges: Record<string, number>; histograms: Record<string, { min: number; max: number; avg: number; count: number }> } {
    const histSnap: Record<string, { min: number; max: number; avg: number; count: number }> = {};
    for (const [name, arr] of this.histograms) {
      if (arr.length > 0) {
        histSnap[name] = {
          min: Math.min(...arr),
          max: Math.max(...arr),
          avg: arr.reduce((a, b) => a + b, 0) / arr.length,
          count: arr.length,
        };
      }
    }
    return {
      counters: Object.fromEntries(this.counters),
      gauges: Object.fromEntries(this.gauges),
      histograms: histSnap,
    };
  }

  getEntries(): MetricEntry[] { return [...this.entries]; }

  reset(): void {
    this.counters.clear();
    this.gauges.clear();
    this.histograms.clear();
    this.entries = [];
  }
}
