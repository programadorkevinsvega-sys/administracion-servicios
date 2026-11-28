interface Env {
  API_ORIGIN: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

export const onRequest = async (context: PagesContext): Promise<Response> => {
  const apiOrigin = context.env.API_ORIGIN;

  if (!apiOrigin) {
    return new Response(JSON.stringify({ error: 'api_origin_not_configured' }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
  }

  const url = new URL(context.request.url);
  const target = new URL(url.pathname + url.search, apiOrigin);
  const headers = new Headers(context.request.headers);
  headers.delete('host');
  headers.delete('content-length');

  if (!headers.get('Cf-Access-Jwt-Assertion')) {
    const cookie = headers.get('Cookie');
    const match = cookie?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/);
    if (match) {
      headers.set('Cf-Access-Jwt-Assertion', decodeURIComponent(match[1]));
    }
  }

  const method = context.request.method;
  const init: RequestInit = { method, headers };

  if (method !== 'GET' && method !== 'HEAD') {
    init.body = context.request.body;
  }

  const response = await fetch(target, init);

  return new Response(response.body, {
    status: response.status,
    headers: response.headers,
  });
};
