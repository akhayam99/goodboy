import { describe, expect, it } from 'vitest';
import { parseFigmaFrameUrl } from './parseFigmaFrameUrl';

const parse = (text: string) => parseFigmaFrameUrl({ text });

describe('parseFigmaFrameUrl', () => {
  it('accepts a design link with a node id and keeps only the path and node id', () => {
    const result = parse(
      ' https://figma.com/design/AcmeFileKey123/Harborline-Checkout?node-id=12-34&t=abc&m=dev ',
    );
    expect(result).toEqual({
      kind: 'ok',
      frame: {
        url: 'https://www.figma.com/design/AcmeFileKey123/Harborline-Checkout?node-id=12-34',
        fileKey: 'AcmeFileKey123',
        nodeId: '12-34',
      },
    });
  });

  it('takes the branch key as the file key for a branch link', () => {
    const result = parse(
      'https://www.figma.com/design/AcmeFileKey123/branch/BranchKey456/Northwind?node-id=1%3A2',
    );
    expect(result.kind === 'ok' ? result.frame.fileKey : null).toBe('BranchKey456');
    expect(result.kind === 'ok' ? result.frame.nodeId : null).toBe('1:2');
  });

  it('refuses a host that only contains figma.com', () => {
    expect(parse('https://figma.com.cascadia.test/design/AcmeFileKey123/x?node-id=1-2')).toEqual({
      kind: 'refused',
      reason: 'not_figma',
    });
    expect(parse('http://www.figma.com/design/AcmeFileKey123/x?node-id=1-2')).toEqual({
      kind: 'refused',
      reason: 'not_figma',
    });
  });

  it('refuses text that is not a url, a link with no file and a link with no node id', () => {
    expect(parse('frame one')).toEqual({ kind: 'refused', reason: 'not_a_url' });
    expect(parse('https://www.figma.com/files/recents')).toEqual({
      kind: 'refused',
      reason: 'no_file_key',
    });
    expect(parse('https://www.figma.com/design/AcmeFileKey123/x')).toEqual({
      kind: 'refused',
      reason: 'no_node_id',
    });
    expect(parse('https://www.figma.com/design/AcmeFileKey123/x?node-id=abc')).toEqual({
      kind: 'refused',
      reason: 'no_node_id',
    });
  });
});
