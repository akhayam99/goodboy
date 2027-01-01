import { describe, expect, it } from 'vitest';
import { repoTrustFoundOf } from './repoTrustFoundOf';

describe('repoTrustFoundOf', () => {
  it.each([
    [['.claude/skills/relay/SKILL.md'], 'a skill that can run commands by itself (relay)'],
    [
      ['.claude/skills/relay/SKILL.md', 'apps/billing/.claude/skills/team/refund/SKILL.md'],
      'skills that can run commands by themselves (relay, refund)',
    ],
    [
      ['a', 'b', 'c', 'd', 'e'].map((name) => `.claude/skills/${name}/SKILL.md`),
      'skills that can run commands by themselves (a, b, c and 2 more)',
    ],
    [
      ['.claude/commands/team/triage.md'],
      'a slash command that can run programs by itself (triage)',
    ],
    [['.claude/skills/shared/'], 'a skill folder that holds more than a skill (shared)'],
    [['.claude/skills/'], 'a skill folder that holds more than a skill'],
    [
      ['.agents/skills/relay/agents/openai.yaml', '.claude/skills/triage/'],
      'skill folders that hold more than skills (relay, triage)',
    ],
    [['.github/skills/relay/SKILL.md'], 'a skill that can run commands by itself (relay)'],
    [
      ['.claude/agents/team/scout.md', '.github/agents/reviewer.agent.md'],
      'agents that can run commands by themselves (scout, reviewer)',
    ],
    [['.agents/hooks.json', '.agents/mcp_config.json'], 'hooks and tool servers'],
    [['.claude/hooks/after.sh', '.github/lsp.json'], 'hooks and tool servers'],
    [['.github/extensions/relay/extension.mjs'], 'plugins'],
    [['.claude/workflows/relay.js'], 'agent settings'],
    [['.claude/settings.json'], 'agent settings'],
    [
      ['.cursor/hooks.json', '.github/hooks/audit.json', '.github/mcp.json', '.mcp.json'],
      'hooks and tool servers',
    ],
    [
      ['.claude/settings.json', '.git/config', '.opencode/plugins/relay.js', '../opencode.json'],
      'plugins, a git config that runs programs, and agent settings',
    ],
    [[], ''],
  ])('%j is %s', (files, words) => {
    expect(repoTrustFoundOf({ files })).toBe(words);
  });
});
