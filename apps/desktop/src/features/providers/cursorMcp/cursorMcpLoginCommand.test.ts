import { describe, expect, it } from 'vitest';
import { cursorMcpLoginCommand } from './cursorMcpLoginCommand';

describe('cursorMcpLoginCommand', () => {
  it('changes into the repo and logs in to the server', () => {
    expect(cursorMcpLoginCommand({ repoPath: '/work/payments-api', server: 'figma' })).toBe(
      'cd /work/payments-api && cursor-agent mcp login figma',
    );
  });

  it('quotes a path with a space or a quote', () => {
    expect(cursorMcpLoginCommand({ repoPath: "/work/Acme's repo", server: 'linear' })).toBe(
      "cd '/work/Acme'\\''s repo' && cursor-agent mcp login linear",
    );
  });
});
