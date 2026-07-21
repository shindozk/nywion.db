import { describe, it, expect } from 'vitest';
import { WsServer, type WsMessage } from '../../src/server/ws';
import { createResponse, createError, parseMessage, ErrorCode } from '../../src/server/protocol';
import { Database } from '../../src';

describe('WsServer', () => {
  it('should add and remove clients', () => {
    const db = new Database({ storage: { adapter: 'memory' } });
    const ws = new WsServer(db);
    const client = ws.addClient(() => {});
    expect(ws.getClientCount()).toBe(1);
    ws.removeClient(client.id);
    expect(ws.getClientCount()).toBe(0);
  });

  it('should handle subscribe/unsubscribe', () => {
    const db = new Database({ storage: { adapter: 'memory' } });
    const ws = new WsServer(db);
    const messages: unknown[] = [];
    const client = ws.addClient((msg) => messages.push(msg));
    ws.handleMessage(client.id, { type: 'subscribe', table: 'users' });
    expect(messages).toHaveLength(1);
    expect((messages[0] as { type: string }).type).toBe('subscribed');
    ws.handleMessage(client.id, { type: 'unsubscribe', table: 'users' });
    expect(messages).toHaveLength(2);
  });

  it('should handle get', async () => {
    const db = new Database({ storage: { adapter: 'memory' } });
    await db.init();
    await db.createTable('users');
    await db.set('u1', { name: 'Alice' }, 'users');
    const ws = new WsServer(db);
    const messages: unknown[] = [];
    const client = ws.addClient((msg) => messages.push(msg));
    ws.handleMessage(client.id, { type: 'get', table: 'users', key: 'u1', id: 'r1' });
    await new Promise((r) => setTimeout(r, 50));
    expect(messages).toHaveLength(1);
    expect((messages[0] as { type: string }).type).toBe('result');
  });

  it('should handle set', async () => {
    const db = new Database({ storage: { adapter: 'memory' } });
    await db.init();
    await db.createTable('users');
    const ws = new WsServer(db);
    const messages: unknown[] = [];
    const client = ws.addClient((msg) => messages.push(msg));
    ws.handleMessage(client.id, { type: 'set', table: 'users', key: 'u1', value: { name: 'Alice' }, id: 'r1' });
    await new Promise((r) => setTimeout(r, 50));
    expect(messages).toHaveLength(1);
  });

  it('should handle delete', async () => {
    const db = new Database({ storage: { adapter: 'memory' } });
    await db.init();
    await db.createTable('users');
    await db.set('u1', { name: 'Alice' }, 'users');
    const ws = new WsServer(db);
    const messages: unknown[] = [];
    const client = ws.addClient((msg) => messages.push(msg));
    ws.handleMessage(client.id, { type: 'delete', table: 'users', key: 'u1', id: 'r1' });
    await new Promise((r) => setTimeout(r, 50));
    expect(messages).toHaveLength(1);
  });
});

describe('Protocol', () => {
  it('should create response', () => {
    const resp = createResponse('r1', { data: 42 });
    expect(resp.id).toBe('r1');
    expect(resp.result).toEqual({ data: 42 });
  });

  it('should create error', () => {
    const resp = createError('r1', ErrorCode.NOT_FOUND, 'not found');
    expect(resp.error).toBeDefined();
    expect(resp.error!.code).toBe(ErrorCode.NOT_FOUND);
  });

  it('should parse valid message', () => {
    const msg = parseMessage('{"id":"r1","method":"get","params":{}}');
    expect(msg).toEqual({ id: 'r1', method: 'get', params: {} });
  });

  it('should return null for invalid message', () => {
    expect(parseMessage('invalid')).toBeNull();
    expect(parseMessage('{}')).toBeNull();
    expect(parseMessage('{"id":1,"method":"get"}')).toBeNull();
  });

  it('should have correct error codes', () => {
    expect(ErrorCode.PARSE_ERROR).toBe(-32700);
    expect(ErrorCode.METHOD_NOT_FOUND).toBe(-32601);
  });
});
