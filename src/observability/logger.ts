export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: number;
  context?: Record<string, unknown>;
}

export interface LoggerOptions {
  enabled?: boolean;
  level?: LogLevel;
  prefix?: string;
}

const LOG_LEVELS: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

export class Logger {
  private enabled: boolean;
  private level: LogLevel;
  private prefix: string;
  private entries: LogEntry[] = [];

  constructor(opts: LoggerOptions = {}) {
    this.enabled = opts.enabled ?? true;
    this.level = opts.level ?? 'info';
    this.prefix = opts.prefix ?? 'nywion';
  }

  debug(message: string, context?: Record<string, unknown>): void {
    this.log('debug', message, context);
  }

  info(message: string, context?: Record<string, unknown>): void {
    this.log('info', message, context);
  }

  warn(message: string, context?: Record<string, unknown>): void {
    this.log('warn', message, context);
  }

  error(message: string, context?: Record<string, unknown>): void {
    this.log('error', message, context);
  }

  private log(level: LogLevel, message: string, context?: Record<string, unknown>): void {
    if (!this.enabled) return;
    if (LOG_LEVELS[level] < LOG_LEVELS[this.level]) return;

    const entry: LogEntry = { level, message, timestamp: Date.now(), context };
    this.entries.push(entry);
    if (this.entries.length > 1000) this.entries.shift();

    const ts = new Date(entry.timestamp).toISOString();
    const prefix = `[${this.prefix}]`;
    const formatted = `${ts} ${prefix} [${level.toUpperCase()}] ${message}`;
    if (context && Object.keys(context).length > 0) {
      console[level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'log'](`${formatted}`, context);
    } else {
      console[level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'log'](formatted);
    }
  }

  getEntries(): LogEntry[] { return [...this.entries]; }
  clear(): void { this.entries = []; }
}
