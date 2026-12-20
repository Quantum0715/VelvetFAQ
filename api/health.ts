import { getHealthPayload } from '../src/server/faqService';

export async function GET(): Promise<Response> {
  return Response.json(getHealthPayload(), {
    status: 200,
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
