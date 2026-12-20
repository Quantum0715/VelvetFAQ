import type { ServerResponse } from 'node:http';
import { handleFaqChat } from '../chatCore';
import {
  getClientIpFromReq,
  readJsonBodyFromNodeReq,
  sendJson,
  type NodeHttpRequest,
} from './nodeAdapter';

export default async function handler(
  req: NodeHttpRequest,
  res: ServerResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  let payload: unknown;
  try {
    payload = await readJsonBodyFromNodeReq(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return;
  }

  try {
    const result = await handleFaqChat(payload, getClientIpFromReq(req));
    sendJson(res, result.status, result.body);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected FAQ server error.';
    sendJson(res, 500, { error: message });
  }
}
