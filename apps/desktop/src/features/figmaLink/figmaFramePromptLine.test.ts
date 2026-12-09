import { describe, expect, it } from 'vitest';
import { figmaFramePromptLine } from './figmaFramePromptLine';

describe('figmaFramePromptLine', () => {
  it('is one line that carries the url and names only read tools', () => {
    const line = figmaFramePromptLine({
      url: 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34',
    });
    expect(line.includes('\n')).toBe(false);
    expect(line).toContain('node-id=12-34');
    expect(line).toContain('get_design_context');
    expect(line).not.toContain('use_figma');
  });
});
