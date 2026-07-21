export interface ProtocolMessage {
  id: string;
  method: string;
  params?: Record<string, unknown>;
}

export interface ProtocolResponse {
  id: string;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export const ErrorCode = {
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
} as const;

export function createResponse(id: string, result?: unknown): ProtocolResponse {
  return { id, result };
}

export function createError(id: string, code: number, message: string, data?: unknown): ProtocolResponse {
  return { id, error: { code, message, data } };
}

export function parseMessage(raw: string): ProtocolMessage | null {
  try {
    const msg = JSON.parse(raw);
    if (typeof msg !== 'object' || msg === null) return null;
    if (typeof msg.id !== 'string' || typeof msg.method !== 'string') return null;
    return msg as ProtocolMessage;
  } catch {
    return null;
  }
}
