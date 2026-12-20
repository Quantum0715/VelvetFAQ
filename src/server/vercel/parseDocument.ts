import { handleParseDocument } from '../faqService';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'anonymous';
  return request.headers.get('x-real-ip') || 'anonymous';
}

export async function POST(request: Request): Promise<Response> {
  let payload: unknown = null;
  try {
    payload = await request.json();
  } catch {
    return Response.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: SECURITY_HEADERS },
    );
  }

  try {
    const result = await handleParseDocument(payload, getClientIp(request));
    return Response.json(result.body, {
      status: result.status,
      headers: SECURITY_HEADERS,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Document parsing error.';
    return Response.json(
      { error: message },
      { status: 500, headers: SECURITY_HEADERS },
    );
  }
}
