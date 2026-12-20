import { handleParseDocument } from '../../src/server/faqService';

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
      {
        status: 400,
        headers: {
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
        },
      },
    );
  }

  const result = await handleParseDocument(payload, getClientIp(request));
  return Response.json(result.body, {
    status: result.status,
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
