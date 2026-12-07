import { describe, expect, it } from 'vitest';
import { PROVIDER_IDS, type ProviderLifecycleAction } from '@goodboy/types';
import { lifecycleCommandOf } from './lifecycleCommandOf';

const ACTIONS: ReadonlyArray<ProviderLifecycleAction> = ['install', 'update', 'login', 'logout'];

describe('lifecycleCommandOf', () => {
  it('picks the macOS and Linux rows exactly as before', () => {
    expect(lifecycleCommandOf({ id: 'cursor', action: 'install', platform: 'darwin' })).toEqual({
      kind: 'run',
      command: 'curl https://cursor.com/install -fsS | bash',
    });
    expect(lifecycleCommandOf({ id: 'cursor', action: 'login', platform: 'linux' })).toEqual({
      kind: 'run',
      command: 'cursor-agent login',
    });
    expect(lifecycleCommandOf({ id: 'gemini', action: 'logout', platform: 'darwin' })).toEqual({
      kind: 'run',
      command: 'rm -rf ~/.gemini/antigravity-cli && echo "antigravity credentials removed"',
    });
    expect(lifecycleCommandOf({ id: 'codex', action: 'update', platform: 'linux' })).toEqual({
      kind: 'run',
      command: 'npm install -g @openai/codex@latest',
    });
  });

  it('picks the vendor Windows command for win32', () => {
    expect(lifecycleCommandOf({ id: 'cursor', action: 'install', platform: 'win32' })).toEqual({
      kind: 'run',
      command: "irm 'https://cursor.com/install?win32=true' | iex",
    });
    expect(lifecycleCommandOf({ id: 'anthropic', action: 'login', platform: 'win32' })).toEqual({
      kind: 'run',
      command: 'claude auth login --claudeai',
    });
    expect(lifecycleCommandOf({ id: 'moonshot', action: 'install', platform: 'win32' })).toEqual({
      kind: 'run',
      command: 'npm install -g opencode-ai',
    });
  });

  it('marks a step with no documented Windows command unavailable with its docs link', () => {
    expect(lifecycleCommandOf({ id: 'gemini', action: 'install', platform: 'win32' })).toEqual({
      kind: 'unavailable',
      docsUrl: 'https://antigravity.google/cli',
    });
    expect(lifecycleCommandOf({ id: 'cursor', action: 'logout', platform: 'win32' })).toEqual({
      kind: 'unavailable',
      docsUrl: 'https://cursor.com/docs/cli/installation',
    });
  });

  it('reports a step the provider does not have as missing on every platform', () => {
    expect(lifecycleCommandOf({ id: 'copilot', action: 'logout', platform: 'win32' })).toEqual({
      kind: 'missing',
    });
    expect(lifecycleCommandOf({ id: 'acp', action: 'install', platform: 'darwin' })).toEqual({
      kind: 'missing',
    });
  });

  it('never runs a bash pipe or a folder delete on Windows', () => {
    for (const id of PROVIDER_IDS) {
      for (const action of ACTIONS) {
        const picked = lifecycleCommandOf({ id, action, platform: 'win32' });
        if (picked.kind !== 'run') {
          continue;
        }
        expect(picked.command, `${id} ${action}`).not.toMatch(/\| bash|rm -rf/);
      }
    }
  });
});
