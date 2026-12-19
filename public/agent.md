# Set up Buoy in this repository

You are an AI coding agent (Claude Code, Cursor, Codex, Windsurf, or similar). The user asked you to set up Buoy so you use this repository's design tokens instead of hardcoding colours, spacing, radii and font sizes.

Work in the repository root. Run the commands yourself. Ask the user only when a step needs their approval (plugin marketplace prompts, writing config, network).

## 1. Install the skill

Fetch the skill and save it where this agent loads project skills:

- Claude Code: `.claude/skills/design-tokens/SKILL.md`
- Cursor: `.cursor/skills/design-tokens/SKILL.md`
- Codex and other agents: the skills directory that agent already uses

```
curl -fsSL https://buoy.design/SKILL.md
```

Or install the plugin, which bundles the skill, the MCP server and the edit hook:

- Skills CLI (Claude Code, Codex, Cursor, Windsurf): `npx skills add ahoybuoy/buoy-plugin`
- Claude Code plugin: `/plugin marketplace add ahoybuoy/buoy` then `/plugin install buoy@buoy`
- Source: https://github.com/ahoybuoy/buoy-plugin

Read https://buoy.design/SKILL.md and follow it for the rest of this session. The skill without the MCP server cannot look up tokens; continue with step 2.

## 2. Register the MCP server

Claude Code:

```
npx @buoy-design/cli mcp install claude
```

That writes `.mcp.json` (the `buoy` server) and a `PostToolUse` hook. Other clients:

```
npx @buoy-design/cli mcp install cursor
npx @buoy-design/cli mcp install codex
npx @buoy-design/cli mcp install windsurf
npx @buoy-design/cli mcp install all
```

If you cannot run the installer, write `.mcp.json` (keep any servers already in the file):

```json
{
  "mcpServers": {
    "buoy": {
      "command": "npx",
      "args": ["-y", "@buoy-design/cli", "mcp", "serve"]
    }
  }
}
```

Cursor, Codex and Windsurf use the same server under their own `mcp.json` (`.cursor/`, `.codex/`, `.windsurf/`). Commit the config so the rest of the team gets the same setup.

## 3. Verify

```
npx @buoy-design/cli drift check
```

If the MCP tools are available, call `list_design_tokens` with no arguments and confirm the repository's tokens come back. Then tell the user Buoy is ready.

## After setup

Before writing UI styles, follow the design-tokens skill: call `context_for_file`, look up tokens with `find_token_for_value`, and check edited files with `check_ui_against_design_system`.

Docs: https://buoy.design/docs/integrations/mcp
Skill: https://buoy.design/SKILL.md
Plugin: https://github.com/ahoybuoy/buoy-plugin
