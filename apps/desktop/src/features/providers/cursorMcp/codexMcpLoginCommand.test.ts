import { describe, expect, it } from 'vitest';
import { codexMcpLoginCommand } from './codexMcpLoginCommand';

describe('codexMcpLoginCommand', () => {
  it('logs in to the named server with no folder change', () => {
    expect(codexMcpLoginCommand({ server: 'figma' })).toBe('codex mcp login figma');
  });

  it('quotes a name with a space', () => {
    expect(codexMcpLoginCommand({ server: 'acme tools' })).toBe("codex mcp login 'acme tools'");
  });
});
