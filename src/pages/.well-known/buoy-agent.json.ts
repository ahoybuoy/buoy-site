import { proxyBuoyAgentDiscovery } from '../../utils/buoy-agent-proxy';

export const prerender = false;

/**
 * Same-origin bridge for agents that start at buoy.design.
 * The live payload stays on api.buoy.design so this site does not hardcode
 * unmerged API routes.
 *
 * This route is SSR (`prerender = false`) on Cloudflare Pages. `_headers`
 * applies only to static assets, so Cache-Control and CORS are set here.
 */
export async function GET() {
  return proxyBuoyAgentDiscovery();
}
