export const prerender = true;

/**
 * JSON Schema for the live https://api.buoy.design/.well-known/buoy-agent.json
 * payload. That document cites this URL as `schema`.
 */
const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://buoy.design/schemas/agent-service/v1',
  title: 'Buoy agent service discovery',
  description:
    'Machine-readable discovery document for Buoy. The live instance is served at https://api.buoy.design/.well-known/buoy-agent.json and mirrored at https://buoy.design/.well-known/buoy-agent.json.',
  type: 'object',
  additionalProperties: true,
  required: [
    'schema',
    'schemaVersion',
    'id',
    'name',
    'description',
    'homepage',
    'interfaces',
    'commerce',
    'permissions',
    'links',
  ],
  properties: {
    schema: {
      type: 'string',
      const: 'https://buoy.design/schemas/agent-service/v1',
    },
    schemaVersion: { type: 'string' },
    id: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
    homepage: { type: 'string', format: 'uri' },
    interfaces: {
      type: 'object',
      additionalProperties: true,
      required: ['catalog', 'mcp', 'publicScan'],
      properties: {
        catalog: { type: 'string', format: 'uri' },
        commerceOpenApi: { type: 'string', format: 'uri' },
        mcp: {
          type: 'object',
          additionalProperties: true,
          required: ['url', 'status', 'publicTools'],
          properties: {
            url: { type: 'string', format: 'uri' },
            status: { type: 'string' },
            publicTools: {
              type: 'array',
              items: { type: 'string' },
            },
          },
        },
        publicScan: {
          type: 'object',
          additionalProperties: true,
          required: ['request', 'report', 'map'],
          properties: {
            request: { type: 'string' },
            report: { type: 'string' },
            map: { type: 'string' },
          },
        },
      },
    },
    commerce: {
      type: 'object',
      additionalProperties: true,
      required: ['status', 'offerIds', 'directMachinePayment'],
      properties: {
        status: { type: 'string' },
        rail: { type: 'string' },
        offerIds: {
          type: 'array',
          items: { type: 'string' },
        },
        delegatedSponsorRequired: { type: 'boolean' },
        directMachinePayment: { type: 'boolean' },
      },
    },
    permissions: {
      type: 'object',
      additionalProperties: true,
      properties: {
        defaultAgentScopes: {
          type: 'array',
          items: { type: 'string' },
        },
        billingAdministration: { type: 'boolean' },
        destructiveProjectActions: { type: 'boolean' },
        githubOrganizationConsentRequired: { type: 'boolean' },
      },
    },
    links: {
      type: 'object',
      additionalProperties: true,
      properties: {
        changelog: { type: 'string', format: 'uri' },
        privacy: { type: 'string', format: 'uri' },
        terms: { type: 'string', format: 'uri' },
        support: { type: 'string', format: 'uri' },
      },
    },
  },
};

export function GET() {
  return new Response(JSON.stringify(schema, null, 2) + '\n', {
    headers: {
      'Content-Type': 'application/schema+json; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
