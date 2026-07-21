import { describe, it, expect, vi } from 'vitest';
import { sleep, retry, debounce, throttle, Mutex, Semaphore } from '../../src/util/async';

describe('sleep', () => {
  it('should resolve after delay', async () => {
    const start = Date.now();
    await sleep(50);
    expect(Date.now() - start).toBeGreaterThanOrEqual(40);
  });
});

describe('retry', () => {
  it('should retry and succeed', async () => {
    let attempts = 0;
    const result = await retry(async () => {
      attempts++;
      if (attempts < 3) throw new Error('fail');
      return 'ok';
    }, 3, 10);
    expect(result).toBe('ok');
    expect(attempts).toBe(3);
  });

  it('should throw after max attempts', async () => {
    await expect(
      retry(async () => { throw new Error('always fail'); }, 2, 10),
    ).rejects.toThrow('always fail');
  });
});

describe('debounce', () => {
  it('should debounce calls', async () => {
    let count = 0;
    const fn = debounce(() => { count++; }, 30);
    fn(); fn(); fn();
    expect(count).toBe(0);
    await sleep(50);
    expect(count).toBe(1);
  });
});

describe('throttle', () => {
  it('should throttle calls', async () => {
    let count = 0;
    const fn = throttle(() => { count++; }, 50);
    fn(); fn(); fn();
    expect(count).toBe(1);
    await sleep(60);
    fn();
    expect(count).toBe(2);
  });
});

describe('Mutex', () => {
  it('should run exclusive', async () => {
    const mutex = new Mutex();
    const order: number[] = [];
    await mutex.runExclusive(async () => { order.push(1); });
    await mutex.runExclusive(async () => { order.push(2); });
    expect(order).toEqual([1, 2]);
  });

  it('should queue operations', async () => {
    const mutex = new Mutex();
    const order: string[] = [];
    const p1 = mutex.runExclusive(async () => { await sleep(20); order.push('a'); });
    const p2 = mutex.runExclusive(async () => { order.push('b'); });
    await Promise.all([p1, p2]);
    expect(order).toEqual(['a', 'b']);
  });
});

describe('Semaphore', () => {
  it('should allow concurrent up to max', async () => {
    const sem = new Semaphore(2);
    let running = 0;
    let maxRunning = 0;
    const tasks = Array(5).fill(null).map(async () => {
      await sem.runExclusive(async () => {
        running++;
        maxRunning = Math.max(maxRunning, running);
        await sleep(10);
        running--;
      });
    });
    await Promise.all(tasks);
    expect(maxRunning).toBeLessThanOrEqual(2);
  });
});
