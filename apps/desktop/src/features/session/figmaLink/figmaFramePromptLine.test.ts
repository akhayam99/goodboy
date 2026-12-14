import { describe, expect, it } from 'vitest';
import { figmaFramePromptLine } from './figmaFramePromptLine';

const URL = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';

describe('figmaFramePromptLine', () => {
  it('is one line that carries the url, the node id and names only read tools', () => {
    const line = figmaFramePromptLine({ url: URL });
    expect(line.includes('\n')).toBe(false);
    expect(line).toContain('node-id=12-34');
    expect(line).toContain('file AcmeFileKey123, node 12-34');
    expect(line).toContain('get_design_context');
    expect(line).not.toContain('use_figma');
    expect(line).not.toContain('Connections page');
  });

  it('keeps the url and names the Connections page when the run has no Figma tools', () => {
    const line = figmaFramePromptLine({ url: URL, isReachable: false });
    expect(line.includes('\n')).toBe(false);
    expect(line).toContain(URL);
    expect(line).toContain('node 12-34');
    expect(line).toContain('Connections page');
    expect(line).toContain('permission settings');
    expect(line).toContain("aren't available in this run");
    expect(line).not.toContain('get_design_context');
  });

  it('asks a Lead to hand the link to the agents it delegates to, connected or not', () => {
    for (const isReachable of [true, false]) {
      const line = figmaFramePromptLine({ url: URL, isReachable, isLead: true });
      expect(line).toContain('node id into the task');
    }
    expect(figmaFramePromptLine({ url: URL, isReachable: false, isLead: true })).toContain(
      "never say that agents can't open Figma",
    );
  });

  it('keeps the raw text when the stored link no longer parses', () => {
    expect(figmaFramePromptLine({ url: 'not a link' })).toContain('not a link.');
  });
});
