import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { EncryptionError } from '../core/errors';

export interface EncryptionOptions {
  enabled: boolean;
  key?: string;
  algorithm?: string;
}

export class Encryption {
  private enabled: boolean;
  private algorithm: string;
  private key: Buffer;
  private ivLength: number;

  constructor(opts: EncryptionOptions = { enabled: false }) {
    this.enabled = opts.enabled;
    this.algorithm = opts.algorithm ?? 'aes-256-gcm';
    this.ivLength = this.algorithm.includes('gcm') || this.algorithm.includes('ccm') ? 12 : 16;

    if (opts.key) {
      this.key = Buffer.from(opts.key, 'base64');
    } else {
      this.key = randomBytes(32);
    }
  }

  get isEnabled(): boolean { return this.enabled; }

  encrypt(plaintext: string): string {
    if (!this.enabled) return plaintext;
    try {
      const iv = randomBytes(this.ivLength);
      const cipher = createCipheriv(this.algorithm, this.key, iv) as ReturnType<typeof createCipheriv> & { getAuthTag(): Buffer };
      const encrypted = Buffer.concat([cipher.update(plaintext, 'utf-8'), cipher.final()]);
      const authTag = cipher.getAuthTag();
      return [iv.toString('base64'), authTag.toString('base64'), encrypted.toString('base64')].join(':');
    } catch (err) {
      throw new EncryptionError('encrypt', err);
    }
  }

  decrypt(ciphertext: string): string {
    if (!this.enabled) return ciphertext;
    try {
      const parts = ciphertext.split(':');
      if (parts.length !== 3) throw new Error('Invalid ciphertext format');
      const iv = Buffer.from(parts[0]!, 'base64');
      const authTag = Buffer.from(parts[1]!, 'base64');
      const enc = Buffer.from(parts[2]!, 'base64');
      const decipher = createDecipheriv(this.algorithm, this.key, iv) as ReturnType<typeof createDecipheriv> & { setAuthTag(tag: Buffer): void };
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([decipher.update(enc), decipher.final()]);
      return decrypted.toString('utf-8');
    } catch (err) {
      throw new EncryptionError('decrypt', err);
    }
  }

  encryptObject<T extends Record<string, unknown>>(obj: T): T | { __encrypted: true; data: string } {
    if (!this.enabled) return obj;
    return { __encrypted: true, data: this.encrypt(JSON.stringify(obj)) };
  }

  decryptObject<T extends Record<string, unknown>>(obj: T): T {
    if (!this.enabled) return obj;
    if (!(obj as Record<string, unknown>).__encrypted) return obj;
    try {
      const data = (obj as Record<string, unknown>).data;
      if (typeof data !== 'string') return obj;
      return JSON.parse(this.decrypt(data)) as T;
    } catch (err) {
      throw new EncryptionError('decryptObject', err);
    }
  }

  static deriveKey(passphrase: string, salt?: Buffer): { key: Buffer; salt: Buffer } {
    const s = salt ?? randomBytes(32);
    const key = scryptSync(passphrase, s, 32);
    return { key, salt: s };
  }
}
