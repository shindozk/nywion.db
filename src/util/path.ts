export function join(...parts: string[]): string {
  return parts
    .map((p) => p.replace(/[/\\]/g, '/'))
    .join('/')
    .replace(/\/+/g, '/')
    .replace(/^\//, '')
    .replace(/\/$/, '') || '.';
}

export function dirname(path: string): string {
  const normalized = path.replace(/[/\\]/g, '/');
  const lastSlash = normalized.lastIndexOf('/');
  if (lastSlash === -1) return '.';
  return normalized.slice(0, lastSlash) || '.';
}

export function basename(path: string, ext?: string): string {
  const normalized = path.replace(/[/\\]/g, '/');
  const lastSlash = normalized.lastIndexOf('/');
  let name = lastSlash === -1 ? normalized : normalized.slice(lastSlash + 1);
  if (ext && name.endsWith(ext)) {
    name = name.slice(0, -ext.length);
  }
  return name;
}

export function extname(path: string): string {
  const name = basename(path);
  const dot = name.lastIndexOf('.');
  if (dot === -1) return '';
  return name.slice(dot);
}

export function relative(from: string, to: string): string {
  const fromParts = from.split('/').filter(Boolean);
  const toParts = to.split('/').filter(Boolean);

  let commonLength = 0;
  while (commonLength < fromParts.length && commonLength < toParts.length) {
    if (fromParts[commonLength] !== toParts[commonLength]) break;
    commonLength++;
  }

  const upCount = fromParts.length - commonLength;
  const ups = Array(upCount).fill('..');
  const rest = toParts.slice(commonLength);

  return [...ups, ...rest].join('/') || '.';
}
