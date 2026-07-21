import { describe, it, expect } from 'vitest';
import { join, dirname, basename, extname, relative } from '../../src/util/path';

describe('join', () => {
  it('should join path parts', () => {
    expect(join('a', 'b', 'c')).toBe('a/b/c');
  });

  it('should handle leading/trailing slashes', () => {
    expect(join('/a/', '/b/', '/c')).toBe('a/b/c');
  });
});

describe('dirname', () => {
  it('should return directory part', () => {
    expect(dirname('a/b/c.txt')).toBe('a/b');
  });

  it('should return . for bare file', () => {
    expect(dirname('file.txt')).toBe('.');
  });
});

describe('basename', () => {
  it('should return filename', () => {
    expect(basename('a/b/c.txt')).toBe('c.txt');
  });

  it('should strip extension', () => {
    expect(basename('a/b/c.txt', '.txt')).toBe('c');
  });
});

describe('extname', () => {
  it('should return extension', () => {
    expect(extname('file.txt')).toBe('.txt');
  });

  it('should return empty for no extension', () => {
    expect(extname('file')).toBe('');
  });
});

describe('relative', () => {
  it('should compute relative path', () => {
    expect(relative('a/b', 'a/b/c/d')).toBe('c/d');
  });

  it('should go up', () => {
    expect(relative('a/b/c', 'a/d')).toBe('../../d');
  });
});
