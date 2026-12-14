import { describe, expect, it } from 'vitest';
import { figmaFramePromptLine } from './figmaFramePromptLine';

const URL = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';
const GOODBOY = {
  kind: 'goodboy',
  imagePath: '/work/ledger-core/.goodboy/figma-frame.png',
  textPath: '/work/ledger-core/.goodboy/figma-frame.md',
} as const;

describe('figmaFramePromptLine', () => {
  it('is one line that carries the url, the node id and names only read tools', () => {
    const line = figmaFramePromptLine({ url: URL });
    expect(line.includes('\n')).toBe(false);
    expect(line).toContain('node-id=12-34');
    expect(line).toContain('file AcmeFileKey123, node 12-34');
    expect(line).toContain('get_design_context');
    expect(line).not.toContain('use_figma');
    expect(line).not.toContain('Connections');
  });

  it('points at the picture and the text Goodboy read when the run has no Figma tools', () => {
    const line = figmaFramePromptLine({ url: URL, access: GOODBOY });
    expect(line.includes('\n')).toBe(false);
    expect(line).toContain('node 12-34');
    expect(line).toContain("read in the app's own browser");
    expect(line).toContain('its picture is at /work/ledger-core/.goodboy/figma-frame.png');
    expect(line).toContain('its text is at /work/ledger-core/.goodboy/figma-frame.md');
    expect(line).not.toContain('get_design_context');
  });

  it('names only the file Goodboy has when one of the two is missing', () => {
    const line = figmaFramePromptLine({
      url: URL,
      access: { ...GOODBOY, imagePath: null },
    });
    expect(line).not.toContain('its picture');
    expect(line).toContain('its text is at');
  });

  it('says why Goodboy could not read, and sends nobody to Connections', () => {
    const line = figmaFramePromptLine({
      url: URL,
      access: { kind: 'blocked', reason: 'not_signed_in' },
    });
    expect(line.includes('\n')).toBe(false);
    expect(line).toContain(URL);
    expect(line).toContain("you're not signed in to Figma");
    expect(line).toContain("don't repeat the reason");
    expect(line).not.toContain('Connections');
    expect(line).not.toContain('get_design_context');
  });

  it('asks a Lead to hand the link to the agents it delegates to, whatever the access', () => {
    const accesses = [{ kind: 'tools' }, GOODBOY, { kind: 'blocked', reason: 'network' }] as const;
    for (const access of accesses) {
      expect(figmaFramePromptLine({ url: URL, access, isLead: true })).toContain('into the task');
    }
    expect(
      figmaFramePromptLine({
        url: URL,
        access: { kind: 'blocked', reason: 'network' },
        isLead: true,
      }),
    ).toContain("never say that agents can't open Figma");
  });

  it('keeps the raw text when the stored link no longer parses', () => {
    expect(figmaFramePromptLine({ url: 'not a link' })).toContain('not a link.');
  });
});
