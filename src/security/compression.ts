import { gzipSync, gunzipSync, deflateSync, inflateSync, brotliCompressSync, brotliDecompressSync } from 'node:zlib';

export interface CompressionOptions {
  enabled: boolean;
  algorithm?: 'gzip' | 'brotli' | 'deflate';
  level?: number;
}

export class Compression {
  private enabled: boolean;
  private algorithm: 'gzip' | 'brotli' | 'deflate';

  constructor(opts: CompressionOptions = { enabled: false }) {
    this.enabled = opts.enabled;
    this.algorithm = opts.algorithm ?? 'gzip';
  }

  get isEnabled(): boolean { return this.enabled; }

  compress(input: string | Buffer): Buffer {
    if (!this.enabled) return Buffer.isBuffer(input) ? input : Buffer.from(input);
    const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf-8');
    switch (this.algorithm) {
      case 'brotli': return brotliCompressSync(buf);
      case 'deflate': return deflateSync(buf);
      default: return gzipSync(buf);
    }
  }

  decompress(input: Buffer): Buffer {
    if (!this.enabled) return input;
    switch (this.algorithm) {
      case 'brotli': return brotliDecompressSync(input);
      case 'deflate': return inflateSync(input);
      default: return gunzipSync(input);
    }
  }

  compressString(input: string): string {
    return this.compress(input).toString('base64');
  }

  decompressString(input: string): string {
    return this.decompress(Buffer.from(input, 'base64')).toString('utf-8');
  }
}
