// Unit tests for src/utils/buoy-agent-proxy.ts.
// Run: npm run test:unit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proxyBuoyAgentDiscovery, BUOY_AGENT_DISCOVERY_SOURCE } from '../src/utils/buoy-agent-proxy.ts';

const LIVE_PAYLOAD = {
  schema: 'https://buoy.design/schemas/agent-service/v1',
  schemaVersion: '1.0',
  id: 'buoy-design-review',
  name: 'Buoy',
  interfaces: {
    mcp: {
      url: 'https://api.buoy.design/mcp',
      publicTools: ['scan_public_repo', 'get_public_report', 'get_public_design_map'],
    },
  },
  commerce: { status: 'prepared', offerIds: [], directMachinePayment: false },
};

function jsonFetch(status, body, contentType = 'application/json') {
  return async (url) => {
    assert.equal(url, BUOY_AGENT_DISCOVERY_SOURCE);
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': contentType },
    });
  };
}

test('2xx upstream returns the discovery JSON and a short public cache', async () => {
  const response = await proxyBuoyAgentDiscovery(jsonFetch(200, LIVE_PAYLOAD));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'public, max-age=300');
  assert.equal(response.headers.get('Content-Type'), 'application/json; charset=utf-8');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  assert.deepEqual(await response.json(), LIVE_PAYLOAD);
});

test('non-2xx upstream is not cached and returns a JSON error', async () => {
  const response = await proxyBuoyAgentDiscovery(
    jsonFetch(503, '<html>upstream unavailable</html>', 'text/html'),
  );
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.notEqual(response.headers.get('Cache-Control'), 'public, max-age=300');
  assert.equal(response.headers.get('Content-Type'), 'application/json; charset=utf-8');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  const body = await response.json();
  assert.equal(body.error, 'Unable to load the live Buoy agent discovery document');
  assert.equal(body.source, BUOY_AGENT_DISCOVERY_SOURCE);
  assert.equal(body.upstreamStatus, 503);
});

test('network failure returns 502 JSON with no-store', async () => {
  const response = await proxyBuoyAgentDiscovery(async () => {
    throw new TypeError('fetch failed');
  });
  assert.equal(response.status, 502);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('Content-Type'), 'application/json; charset=utf-8');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  const body = await response.json();
  assert.equal(body.error, 'Unable to load the live Buoy agent discovery document');
  assert.equal(body.source, BUOY_AGENT_DISCOVERY_SOURCE);
});
