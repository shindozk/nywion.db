import type { Database } from '../core/database';
import type { Key, JsonValue, TableName } from '../core/types';

export type WsMessage =
  | { type: 'subscribe'; table: TableName }
  | { type: 'unsubscribe'; table: TableName }
  | { type: 'get'; table: TableName; key: Key; id: string }
  | { type: 'set'; table: TableName; key: Key; value: JsonValue; id: string }
  | { type: 'delete'; table: TableName; key: Key; id: string }
  | { type: 'query'; table: TableName; filter?: unknown; id: string };

export type WsResponse =
  | { type: 'subscribed'; table: TableName }
  | { type: 'unsubscribed'; table: TableName }
  | { type: 'result'; id: string; data?: unknown; error?: string }
  | { type: 'change'; table: TableName; key: Key; op: 'set' | 'delete'; value?: JsonValue };

export interface WsClient {
  id: string;
  send(msg: WsResponse): void;
  subscribe(table: TableName): void;
  unsubscribe(table: TableName): void;
  subscriptions: Set<TableName>;
}

export class WsServer {
  private db: Database;
  private clients = new Map<string, WsClient>();
  private tableSubscribers = new Map<TableName, Set<string>>();
  private idCounter = 0;

  constructor(db: Database) {
    this.db = db;
  }

  addClient(sendFn: (msg: WsResponse) => void): WsClient {
    const id = `ws_${++this.idCounter}`;
    const subscriptions = new Set<TableName>();
    const client: WsClient = {
      id,
      send: sendFn,
      subscriptions,
      subscribe: (table: TableName) => subscriptions.add(table),
      unsubscribe: (table: TableName) => subscriptions.delete(table),
    };
    this.clients.set(id, client);
    return client;
  }

  removeClient(id: string): void {
    const client = this.clients.get(id);
    if (client) {
      for (const table of client.subscriptions) {
        const subs = this.tableSubscribers.get(table);
        if (subs) subs.delete(id);
      }
      this.clients.delete(id);
    }
  }

  handleMessage(clientId: string, msg: WsMessage): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    switch (msg.type) {
      case 'subscribe': {
        client.subscribe(msg.table);
        let subs = this.tableSubscribers.get(msg.table);
        if (!subs) {
          subs = new Set();
          this.tableSubscribers.set(msg.table, subs);
        }
        subs.add(clientId);
        client.send({ type: 'subscribed', table: msg.table });
        break;
      }
      case 'unsubscribe': {
        client.unsubscribe(msg.table);
        const subs = this.tableSubscribers.get(msg.table);
        if (subs) subs.delete(clientId);
        client.send({ type: 'unsubscribed', table: msg.table });
        break;
      }
      case 'get': {
        this.db.get(msg.key, msg.table).then((value) => {
          client.send({ type: 'result', id: msg.id, data: value });
        }).catch((err) => {
          client.send({ type: 'result', id: msg.id, error: (err as Error).message });
        });
        break;
      }
      case 'set': {
        this.db.set(msg.key, msg.value, msg.table).then(() => {
          client.send({ type: 'result', id: msg.id, data: true });
          this.broadcast(msg.table, { type: 'change', table: msg.table, key: msg.key, op: 'set', value: msg.value }, clientId);
        }).catch((err) => {
          client.send({ type: 'result', id: msg.id, error: (err as Error).message });
        });
        break;
      }
      case 'delete': {
        this.db.delete(msg.key, msg.table).then((deleted) => {
          client.send({ type: 'result', id: msg.id, data: deleted });
          this.broadcast(msg.table, { type: 'change', table: msg.table, key: msg.key, op: 'delete' }, clientId);
        }).catch((err) => {
          client.send({ type: 'result', id: msg.id, error: (err as Error).message });
        });
        break;
      }
    }
  }

  private broadcast(table: TableName, msg: WsResponse, excludeId?: string): void {
    const subs = this.tableSubscribers.get(table);
    if (!subs) return;
    for (const id of subs) {
      if (id === excludeId) continue;
      this.clients.get(id)?.send(msg);
    }
  }

  getClientCount(): number { return this.clients.size; }
}
