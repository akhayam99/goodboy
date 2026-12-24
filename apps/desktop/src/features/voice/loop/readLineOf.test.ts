import { LOOK_TOOLS } from '@goodboy/core/voice';
import { describe, expect, it } from 'vitest';
import { lookLabelOf } from './lookLabelOf';
import { readLineOf } from './readLineOf';

const TOOL_ID = /[a-z]\.[a-z]|[a-z][A-Z]|_/;
const NAMES = [...LOOK_TOOLS.map((tool) => tool.name), 'look.somethingNew', 'mcp.read_file'];

describe('the label of a read', () => {
  it.each(NAMES)('says %s in plain words', (tool) => {
    expect(lookLabelOf({ tool })).not.toMatch(TOOL_ID);
    expect(readLineOf({ tools: [tool] })).not.toMatch(TOOL_ID);
    expect(readLineOf({ tools: [tool] }).startsWith('Read the ')).toBe(true);
  });

  it('writes one line for several reads and names each once', () => {
    expect(readLineOf({ tools: ['look.terminal', 'look.diff', 'look.terminal'] })).toBe(
      'Read the terminal and the diff',
    );
    expect(readLineOf({ tools: ['look.terminal', 'look.page', 'look.diff'] })).toBe(
      'Read the terminal, the page in the browser and the diff',
    );
  });
});
