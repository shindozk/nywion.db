import { describe, it, expect } from 'vitest';
import { Logger } from '../../src/observability/logger';
import { Metrics } from '../../src/observability/metrics';
import { Tracer } from '../../src/observability/tracer';

describe('Logger', () => {
  it('should log messages', () => {
    const logger = new Logger({ enabled: true });
    logger.info('test message');
    const entries = logger.getEntries();
    expect(entries.length).toBeGreaterThan(0);
    expect(entries[entries.length - 1].message).toBe('test message');
  });

  it('should respect log level', () => {
    const logger = new Logger({ enabled: true, level: 'error' });
    logger.info('should not appear');
    logger.error('should appear');
    const entries = logger.getEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0].level).toBe('error');
  });

  it('should clear entries', () => {
    const logger = new Logger({ enabled: true });
    logger.info('test');
    logger.clear();
    expect(logger.getEntries()).toHaveLength(0);
  });

  it('should store context', () => {
    const logger = new Logger({ enabled: true });
    logger.info('test', { key: 'value' });
    const entries = logger.getEntries();
    expect(entries[entries.length - 1].context).toEqual({ key: 'value' });
  });

  it('should not log when disabled', () => {
    const logger = new Logger({ enabled: false });
    logger.info('test');
    expect(logger.getEntries()).toHaveLength(0);
  });
});

describe('Metrics', () => {
  it('should track counters', () => {
    const m = new Metrics();
    m.counter('requests');
    m.counter('requests');
    m.counter('requests');
    expect(m.getCounter('requests')).toBe(3);
  });

  it('should track gauges', () => {
    const m = new Metrics();
    m.gauge('temperature', 42);
    expect(m.getGauge('temperature')).toBe(42);
  });

  it('should track histograms', () => {
    const m = new Metrics();
    m.histogram('latency', 10);
    m.histogram('latency', 20);
    m.histogram('latency', 30);
    const h = m.getHistogram('latency');
    expect(h).toBeDefined();
    expect(h!.min).toBe(10);
    expect(h!.max).toBe(30);
    expect(h!.avg).toBe(20);
    expect(h!.count).toBe(3);
  });

  it('should return snapshot', () => {
    const m = new Metrics();
    m.counter('c', 5);
    m.gauge('g', 10);
    const snap = m.snapshot();
    expect(snap.counters.c).toBe(5);
    expect(snap.gauges.g).toBe(10);
  });

  it('should reset', () => {
    const m = new Metrics();
    m.counter('c', 5);
    m.reset();
    expect(m.getCounter('c')).toBe(0);
  });

  it('should return entries', () => {
    const m = new Metrics();
    m.counter('c', 1);
    m.counter('c', 2);
    expect(m.getEntries()).toHaveLength(2);
  });
});

describe('Tracer', () => {
  it('should trace sync spans', () => {
    const t = new Tracer();
    const result = t.span('test', () => 42);
    expect(result).toBe(42);
    expect(t.getSpans()).toHaveLength(1);
    expect(t.getSpans()[0].name).toBe('test');
    expect(t.getSpans()[0].duration).toBeDefined();
  });

  it('should trace async spans', async () => {
    const t = new Tracer();
    const result = await t.spanAsync('test', async () => 42);
    expect(result).toBe(42);
  });

  it('should track span errors', () => {
    const t = new Tracer();
    try {
      t.span('fail', () => { throw new Error('oops'); });
    } catch {}
    expect(t.getSpans()[0].tags.error).toBe('oops');
  });

  it('should support nested spans', () => {
    const t = new Tracer();
    t.span('outer', () => {
      t.span('inner', () => {});
    });
    expect(t.getSpans()).toHaveLength(2);
  });

  it('should reset', () => {
    const t = new Tracer();
    t.span('test', () => {});
    t.reset();
    expect(t.getSpans()).toHaveLength(0);
  });
});
