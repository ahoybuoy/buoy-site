export const prerender = false;

const SOURCE = 'https://api.buoy.design/.well-known/buoy-agent.json';

/**
 * Same-origin bridge for agents that start at buoy.design.
 * The live payload stays on api.buoy.design so this site does not hardcode
 * unmerged API routes.
 */
export async function GET() {
  try {
    const upstream = await fetch(SOURCE, {
      headers: { Accept: 'application/json' },
    });
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch {
    return new Response(JSON.stringify({
      error: 'Unable to load the live Buoy agent discovery document',
      source: SOURCE,
    }), {
      status: 502,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }
}
