import type { ServerResponse } from 'node:http';
import { getHealthPayload } from '../healthCore';
import { sendJson, type NodeHttpRequest } from './nodeAdapter';

export default async function handler(
  req: NodeHttpRequest,
  res: ServerResponse,
): Promise<void> {
  try {
    if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      sendJson(res, 405, { error: 'Method not allowed.' });
      return;
    }
    sendJson(res, 200, getHealthPayload());
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Health check failed.';
    sendJson(res, 500, { ok: false, error: message });
  }
}
