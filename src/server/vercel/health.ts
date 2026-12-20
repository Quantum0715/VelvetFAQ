import { getHealthPayload } from '../faqService';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

export async function GET(): Promise<Response> {
  try {
    return Response.json(getHealthPayload(), {
      status: 200,
      headers: SECURITY_HEADERS,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Health check failed.';
    return Response.json(
      { ok: false, error: message },
      { status: 500, headers: SECURITY_HEADERS },
    );
  }
}
