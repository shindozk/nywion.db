import type { DatabaseConfig } from './types';

export const DEFAULT_CONFIG: DatabaseConfig = {
  name: 'nywion.db',
  storage: {
    adapter: 'hybrid',
    path: './data',
    pretty: true,
    wal: true,
    compactInterval: 300_000,
  },
  cache: {
    maxSize: 10_000,
    defaultTtl: 60_000,
    strategy: 'lru',
  },
  security: {
    encryption: { enabled: false },
    compression: { enabled: false },
  },
  transactions: {
    timeout: 30_000,
    isolation: 'snapshot',
  },
  observability: {
    logging: true,
    metrics: true,
    telemetry: false,
  },
};

export function mergeConfig(partial: Partial<DatabaseConfig>): DatabaseConfig {
  const sec = partial.security;
  return {
    ...DEFAULT_CONFIG,
    ...partial,
    storage: { ...DEFAULT_CONFIG.storage, ...partial.storage },
    cache: { ...DEFAULT_CONFIG.cache, ...partial.cache },
    security: sec
      ? {
          encryption: { ...DEFAULT_CONFIG.security!.encryption, ...sec.encryption } as NonNullable<DatabaseConfig['security']>['encryption'],
          compression: { ...DEFAULT_CONFIG.security!.compression, ...sec.compression } as NonNullable<DatabaseConfig['security']>['compression'],
        }
      : DEFAULT_CONFIG.security,
    transactions: { ...DEFAULT_CONFIG.transactions, ...partial.transactions },
    observability: { ...DEFAULT_CONFIG.observability, ...partial.observability },
  };
}
