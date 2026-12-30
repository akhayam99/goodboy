// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { goalFromThread } from './goalFromThread';

const NAMES = new Map([['U1', 'Ada']]);
const TOKEN = `eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOi-_IxMjM0NTY3ODkwIn0.dozjgNryP4J3-_jVmNHl0w5N__XgL0n3I9PlFUP0THsR8U`;

type SaidParams = { readonly count: number };

const manyOf = ({ count }: SaidParams) =>
  Array.from({ length: count }, (_, index) => ({
    userId: 'U1',
    text: `Note ${index + 1}. ${'word '.repeat(20)}`,
  }));

describe('goalFromThread', () => {
  it('covers a key whose characters the drawing of the text would escape', () => {
    const goal = goalFromThread({
      place: '#payments-api',
      messages: [{ userId: 'U1', text: `It answers ${TOKEN} here` }],
      userNames: NAMES,
    });

    expect(goal).toBe('Slack thread in #payments-api\n\nAda: It answers [secret] here');
  });

  it('keeps the start of a long thread, where the question is', () => {
    const goal = goalFromThread({
      place: '#payments-api',
      messages: manyOf({ count: 100 }),
      userNames: NAMES,
    });

    expect(goal).toContain('Note 1. ');
    expect(goal).not.toContain('Note 100. ');
    expect(goal).toContain('Full thread: #payments-api');
  });

  it('keeps the newest of many direct messages, and says how many', () => {
    const goal = goalFromThread({
      place: null,
      isTalk: true,
      messages: manyOf({ count: 100 }),
      userNames: NAMES,
    });

    const kept = goal.match(/Note \d+\. /g) ?? [];
    expect(goal.startsWith(`The last ${kept.length} Slack messages\n\n`)).toBe(true);
    expect(goal).toContain('Note 100. ');
    expect(goal).not.toContain('Note 1. ');
    expect(goal.length).toBeLessThan(2100);
  });

  it('keeps the start of one direct message that is too long alone', () => {
    const goal = goalFromThread({
      place: null,
      isTalk: true,
      messages: [...manyOf({ count: 3 }), { userId: 'U1', text: `Look. ${'word '.repeat(900)}` }],
      userNames: NAMES,
    });

    expect(goal.startsWith('The last Slack message\n\nAda: Look. word')).toBe(true);
    expect(goal.length).toBeLessThan(2100);
  });

  it('names no place of a cut thread that is not public', () => {
    const goal = goalFromThread({
      place: null,
      messages: manyOf({ count: 100 }),
      userNames: NAMES,
    });

    expect(goal.startsWith('Slack thread\n\nAda: Note 1. ')).toBe(true);
    expect(goal.endsWith('Full thread: Slack')).toBe(true);
  });
});
