import { describe, it, expect } from 'vitest';
import { Encryption } from '../../src/security/encryption';
import { Compression } from '../../src/security/compression';
import { AccessControl } from '../../src/security/access';

describe('Encryption', () => {
  it('should encrypt and decrypt', () => {
    const enc = new Encryption({ enabled: true });
    const plaintext = 'hello world';
    const ciphertext = enc.encrypt(plaintext);
    expect(ciphertext).not.toBe(plaintext);
    const decrypted = enc.decrypt(ciphertext);
    expect(decrypted).toBe(plaintext);
  });

  it('should pass through when disabled', () => {
    const enc = new Encryption({ enabled: false });
    expect(enc.encrypt('test')).toBe('test');
    expect(enc.decrypt('test')).toBe('test');
  });

  it('should encrypt and decrypt objects', () => {
    const enc = new Encryption({ enabled: true });
    const obj = { name: 'Alice', age: 30 };
    const encrypted = enc.encryptObject(obj);
    expect(encrypted).toHaveProperty('__encrypted', true);
    const decrypted = enc.decryptObject(encrypted as Record<string, unknown>);
    expect(decrypted).toEqual(obj);
  });

  it('should pass through objects when disabled', () => {
    const enc = new Encryption({ enabled: false });
    const obj = { name: 'Alice' };
    expect(enc.encryptObject(obj)).toBe(obj);
  });

  it('should report isEnabled', () => {
    expect(new Encryption({ enabled: true }).isEnabled).toBe(true);
    expect(new Encryption({ enabled: false }).isEnabled).toBe(false);
  });
});

describe('Compression', () => {
  it('should compress and decompress with gzip', () => {
    const comp = new Compression({ enabled: true, algorithm: 'gzip' });
    const data = 'hello world '.repeat(100);
    const compressed = comp.compress(data);
    expect(compressed.length).toBeLessThan(Buffer.byteLength(data));
    const decompressed = comp.decompress(compressed);
    expect(decompressed.toString()).toBe(data);
  });

  it('should compress and decompress with brotli', () => {
    const comp = new Compression({ enabled: true, algorithm: 'brotli' });
    const data = 'hello world '.repeat(100);
    const compressed = comp.compress(data);
    const decompressed = comp.decompress(compressed);
    expect(decompressed.toString()).toBe(data);
  });

  it('should compress and decompress with deflate', () => {
    const comp = new Compression({ enabled: true, algorithm: 'deflate' });
    const data = 'hello world '.repeat(100);
    const compressed = comp.compress(data);
    const decompressed = comp.decompress(compressed);
    expect(decompressed.toString()).toBe(data);
  });

  it('should pass through when disabled', () => {
    const comp = new Compression({ enabled: false });
    const data = 'hello';
    expect(comp.compress(data).toString()).toBe(data);
  });

  it('should handle string compress/decompress', () => {
    const comp = new Compression({ enabled: true, algorithm: 'gzip' });
    const data = 'hello world';
    const compressed = comp.compressString(data);
    const decompressed = comp.decompressString(compressed);
    expect(decompressed).toBe(data);
  });
});

describe('AccessControl', () => {
  it('should allow all by default', () => {
    const ac = new AccessControl();
    expect(ac.can('users', 'read')).toBe(true);
    expect(ac.can('users', 'write')).toBe(true);
  });

  it('should restrict by rule', () => {
    const ac = new AccessControl();
    ac.addRule({ table: 'users', operations: ['read'] });
    expect(ac.can('users', 'read')).toBe(true);
    expect(ac.can('users', 'write')).toBe(false);
  });

  it('should support roles', () => {
    const ac = new AccessControl();
    ac.addRule({ table: 'users', operations: ['read', 'write'], roles: ['admin'] });
    expect(ac.can('users', 'read', 'admin')).toBe(true);
    expect(ac.can('users', 'read', 'user')).toBe(false);
  });

  it('should support wildcard table', () => {
    const ac = new AccessControl();
    ac.addRule({ table: '*', operations: ['read'] });
    expect(ac.can('anything', 'read')).toBe(true);
    expect(ac.can('anything', 'write')).toBe(false);
  });

  it('should list rules', () => {
    const ac = new AccessControl();
    ac.addRule({ table: 'users', operations: ['read'] });
    expect(ac.listRules()).toHaveLength(1);
  });

  it('should remove rules', () => {
    const ac = new AccessControl();
    ac.addRule({ table: 'users', operations: ['read'] });
    ac.removeRule('users');
    expect(ac.listRules()).toHaveLength(0);
  });
});
