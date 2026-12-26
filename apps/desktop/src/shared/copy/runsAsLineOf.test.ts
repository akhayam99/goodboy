import { describe, expect, it } from 'vitest';
import { runsAsLineOf } from './runsAsLineOf';

const CLAUDE = { id: 'anthropic', label: 'Claude' } as const;
const CODEX = { id: 'codex', label: 'Codex' } as const;
const CURSOR = { id: 'cursor', label: 'Cursor' } as const;
const GEMINI = { id: 'gemini', label: 'Gemini' } as const;
const COPILOT = { id: 'copilot', label: 'Copilot' } as const;

describe('what a permission mode becomes on the connected agents', () => {
  it('names only the agents that run it as another mode', () => {
    expect(runsAsLineOf({ mode: 'default', agents: [CLAUDE, CODEX, CURSOR] })).toBe(
      'On Codex and Cursor it runs as Read only.',
    );
    expect(runsAsLineOf({ mode: 'acceptEdits', agents: [CLAUDE, CODEX, CURSOR] })).toBe(
      'On Cursor it runs as Read only.',
    );
  });

  it('counts them when the names would be too many', () => {
    expect(runsAsLineOf({ mode: 'default', agents: [CODEX, CURSOR, GEMINI, COPILOT] })).toBe(
      'On 4 of your agents it runs as Read only.',
    );
  });

  it('says nothing when every agent holds the mode, or none is connected', () => {
    expect(runsAsLineOf({ mode: 'default', agents: [CLAUDE] })).toBeNull();
    expect(runsAsLineOf({ mode: 'bypassPermissions', agents: [CODEX, CURSOR] })).toBeNull();
    expect(runsAsLineOf({ mode: 'default', agents: [] })).toBeNull();
  });
});
