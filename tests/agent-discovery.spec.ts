import { test, expect } from '@playwright/test';

test.describe('Agent discovery', () => {
  test('pages advertise llms.txt with rel=describedby', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('link[rel="describedby"][href="/llms.txt"]')).toHaveAttribute(
      'type',
      'text/markdown',
    );
    await expect(
      page.locator('link[rel="describedby"][href="/.well-known/buoy-agent.json"]'),
    ).toHaveAttribute('type', 'application/json');
  });

  test('/llms.txt serves canonical pricing, discovery links, hosted MCP, and unavailable checkout', async ({
    request,
  }) => {
    const response = await request.get('/llms.txt');
    expect(response.ok()).toBeTruthy();
    const text = await response.text();

    expect(text).toContain('$149');
    expect(text).toMatch(/\$500/);
    expect(text).not.toContain('$49/month');
    expect(text).not.toContain('$5,000/year');
    expect(text).not.toContain('$5000/year');

    expect(text).toContain('https://buoy.design/.well-known/buoy-agent.json');
    expect(text).toContain('https://api.buoy.design/.well-known/buoy-agent.json');
    expect(text).toContain('https://api.buoy.design/mcp');
    expect(text).toContain('scan_public_repo');
    expect(text).toContain('get_public_report');
    expect(text).toContain('get_public_design_map');
    expect(text).toContain('POST https://api.buoy.design/public/scan');
    expect(text).toContain('https://buoy.design/agent.md');
    expect(text).toContain('https://buoy.design/SKILL.md');
    expect(text).toContain('https://api.buoy.design/agent-commerce/catalog');

    expect(text.toLowerCase()).toContain('not enabled');
    expect(text).toContain('prepared');
    expect(text).toContain('https://github.com/marketplace/buoy-design');
    expect(text).toContain('https://buoy.design/pricing');
    expect(text).not.toContain('/v1/');
  });

  test('/agent.md covers hosted access, discovery, and unavailable agent checkout', async ({
    request,
  }) => {
    const response = await request.get('/agent.md');
    expect(response.ok()).toBeTruthy();
    const text = await response.text();

    expect(text).toContain('Hosted / Zero-Install Access');
    expect(text).toContain('https://api.buoy.design/mcp');
    expect(text).toContain('/.well-known/buoy-agent.json');
    expect(text.toLowerCase()).toContain('not enabled');
    expect(text).toContain('prepared');
    expect(text).toContain('npx @buoy-design/cli mcp install');
    expect(text).toContain('$149');
    expect(text).toMatch(/\$500/);
  });

  test('/.well-known/buoy-agent.json resolves to the live discovery document', async ({
    request,
  }) => {
    const response = await request.get('/.well-known/buoy-agent.json');
    expect(response.ok()).toBeTruthy();
    const contentType = response.headers()['content-type'] ?? '';
    expect(contentType).toContain('json');
    expect(response.headers()['cache-control']).toBe('public, max-age=300');
    expect(response.headers()['access-control-allow-origin']).toBe('*');

    const body = await response.json();
    expect(body.schema).toBe('https://buoy.design/schemas/agent-service/v1');
    expect(body.interfaces?.mcp?.url).toBe('https://api.buoy.design/mcp');
    expect(body.interfaces?.mcp?.publicTools).toEqual([
      'scan_public_repo',
      'get_public_report',
      'get_public_design_map',
    ]);
    expect(body.commerce?.status).toBe('prepared');
    expect(body.commerce?.offerIds).toEqual([]);
    expect(body.commerce?.directMachinePayment).toBe(false);
  });

  test('/schemas/agent-service/v1 publishes the cited JSON Schema', async ({ request }) => {
    const response = await request.get('/schemas/agent-service/v1');
    expect(response.ok()).toBeTruthy();
    const schema = await response.json();
    expect(schema.$id).toBe('https://buoy.design/schemas/agent-service/v1');
    expect(schema.properties?.schema?.const).toBe('https://buoy.design/schemas/agent-service/v1');
    expect(schema.required).toEqual(
      expect.arrayContaining(['schema', 'interfaces', 'commerce', 'permissions']),
    );
  });
});
