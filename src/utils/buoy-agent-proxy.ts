export const BUOY_AGENT_DISCOVERY_SOURCE =
  'https://api.buoy.design/.well-known/buoy-agent.json';

const SUCCESS_CACHE = 'public, max-age=300';
const ERROR_CACHE = 'no-store';

type FetchLike = typeof fetch;

function jsonResponse(
  body: unknown,
  status: number,
  cacheControl: string,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
      'Access-Control-Allow-Origin': '*',
    },
  });
}

function discoveryError(
  status: number,
  message: string,
  extra: Record<string, unknown> = {},
): Response {
  return jsonResponse(
    {
      error: message,
      source: BUOY_AGENT_DISCOVERY_SOURCE,
      ...extra,
    },
    status,
    ERROR_CACHE,
  );
}

/**
 * Proxy the live api.buoy.design discovery document.
 * Success responses may be cached briefly. Upstream errors and network
 * failures are never cached, and error bodies are always JSON.
 */
export async function proxyBuoyAgentDiscovery(
  fetchImpl: FetchLike = fetch,
): Promise<Response> {
  try {
    const upstream = await fetchImpl(BUOY_AGENT_DISCOVERY_SOURCE, {
      headers: { Accept: 'application/json' },
    });
    const body = await upstream.text();

    if (!upstream.ok) {
      return discoveryError(
        upstream.status,
        'Unable to load the live Buoy agent discovery document',
        { upstreamStatus: upstream.status },
      );
    }

    try {
      JSON.parse(body);
    } catch {
      return discoveryError(
        502,
        'Live Buoy agent discovery document was not valid JSON',
        { upstreamStatus: upstream.status },
      );
    }

    return new Response(body, {
      status: upstream.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': SUCCESS_CACHE,
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch {
    return discoveryError(
      502,
      'Unable to load the live Buoy agent discovery document',
    );
  }
}
