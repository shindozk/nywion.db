import * as http from 'node:http';
import type { Database } from '../core/database';
import type { JsonValue } from '../core/types';

export interface HttpServerOptions {
  port?: number;
  host?: string;
  cors?: boolean;
}

export class HttpServer {
  private server: http.Server | null = null;
  private db: Database;
  private port: number;
  private host: string;

  constructor(db: Database, opts: HttpServerOptions = {}) {
    this.db = db;
    this.port = opts.port ?? 3000;
    this.host = opts.host ?? '0.0.0.0';
  }

  async start(): Promise<void> {
    this.server = http.createServer((req, res) => this.handleRequest(req, res));
    return new Promise((resolve) => {
      this.server!.listen(this.port, this.host, () => resolve());
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) this.server.close(() => resolve());
      else resolve();
    });
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    const method = req.method ?? 'GET';
    const path = url.pathname;

    try {
      if (method === 'GET' && path === '/health') {
        this.json(res, 200, { status: 'ok', uptime: process.uptime() });
        return;
      }

      if (method === 'GET' && path === '/tables') {
        const tables = await this.db.listTables();
        this.json(res, 200, { tables });
        return;
      }

      if (method === 'GET' && path.startsWith('/api/') && path.endsWith('/query')) {
        const parts = path.split('/').filter(Boolean);
        if (parts.length >= 2) {
          const table = parts[1]!;
          const filterParam = url.searchParams.get('filter');
          const sortParam = url.searchParams.get('sort');
          const limitParam = url.searchParams.get('limit');
          const offsetParam = url.searchParams.get('offset');

          let filter: import('../core/types').Filter | undefined = undefined;
          if (filterParam) {
            try { filter = JSON.parse(filterParam) as import('../core/types').Filter; } catch {}
          }

          let sort = undefined;
          if (sortParam) {
            try { sort = JSON.parse(sortParam); } catch {}
          }

          const limit = limitParam ? parseInt(limitParam, 10) : undefined;
          const offset = offsetParam ? parseInt(offsetParam, 10) : undefined;

          const result = await this.db.query(table, filter, { sort, limit, offset });
          this.json(res, 200, result);
          return;
        }
      }

      if (method === 'GET' && path.startsWith('/api/')) {
        const parts = path.split('/').filter(Boolean);
        if (parts.length >= 3) {
          const table = parts[1]!;
          const key = parts.slice(2).join('/');
          const value = await this.db.get(key, table);
          if (value !== undefined) {
            this.json(res, 200, { value });
          } else {
            this.json(res, 404, { error: 'Not found' });
          }
          return;
        }
      }

      if (method === 'POST' && path.startsWith('/api/') && path.endsWith('/query')) {
        const body = await this.readBody(req);
        const parts = path.split('/').filter(Boolean);
        if (parts.length >= 2) {
          const table = parts[1]!;
          const result = await this.db.query(table, body.filter as import('../core/types').Filter, {
            sort: body.sort as import('../core/types').SortSpec[],
            projection: body.projection as import('../core/types').ProjectionSpec,
            limit: body.limit as number | undefined,
            offset: body.offset as number | undefined,
          });
          this.json(res, 200, result);
          return;
        }
      }

      if (method === 'POST' && path.startsWith('/api/')) {
        const body = await this.readBody(req);
        const parts = path.split('/').filter(Boolean);
        if (parts.length >= 2) {
          const table = parts[1]!;
          const key = parts[2] ?? body.key;
          if (key) {
            await this.db.set(String(key), (body.value ?? body) as JsonValue, table);
            this.json(res, 201, { ok: true });
          } else {
            this.json(res, 400, { error: 'Missing key' });
          }
          return;
        }
      }

      if (method === 'DELETE' && path.startsWith('/api/')) {
        const parts = path.split('/').filter(Boolean);
        if (parts.length >= 3) {
          const table = parts[1]!;
          const key = parts.slice(2).join('/');
          const deleted = await this.db.delete(key, table);
          this.json(res, 200, { deleted });
          return;
        }
      }

      this.json(res, 404, { error: 'Not found' });
    } catch (err) {
      this.json(res, 500, { error: (err as Error).message });
    }
  }

  private json(res: http.ServerResponse, status: number, data: unknown): void {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  }

  private readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
    return new Promise((resolve) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString()));
        } catch {
          resolve({});
        }
      });
    });
  }
}
