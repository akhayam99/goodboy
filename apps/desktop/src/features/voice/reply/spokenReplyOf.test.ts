import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { describe, expect, it } from 'vitest';
import { spokenReplyOf } from './spokenReplyOf';

const say = (markdown: string): string | null => spokenReplyOf({ markdown });

describe('the words of an answer that are read aloud', () => {
  it('reads a short answer as it is', () => {
    expect(say('Two sessions need you.')).toBe('Two sessions need you.');
  });

  it('stops after two sentences', () => {
    expect(say('Checks passed. Nobody reviewed it yet. Ask Harborline. Then merge.')).toBe(
      'Checks passed. Nobody reviewed it yet.',
    );
  });

  it('takes the text of bold, italic, plain code and links', () => {
    expect(say('**Checks** _passed_ on `payments-api`, see [the run](https://acme.test/1).')).toBe(
      'Checks passed on payments-api, see the run.',
    );
  });

  it('leaves out code, lists, headings, tables and quotes', () => {
    const markdown = [
      '# Result',
      'Two failed:',
      '- the webhook test',
      '1. the refund test',
      '| a | b |',
      '> quoted',
      '```ts',
      'const retries = 2;',
      '```',
      'Both time out.',
    ].join('\n');

    expect(say(markdown)).toBe('Two failed: Both time out.');
  });

  it('names a path, a link and a file in words and skips a sentence of code', () => {
    expect(
      say(
        'It is in apps/ledger-core/src. See https://acme.test/runs. Open retry.ts first. Call `send()` twice.',
      ),
    ).toBe('It is in src. See acme.test.');
    expect(say('Open retry.ts first. Call `send()` twice.')).toBe(
      'Open retry ts first. Call send twice.',
    );
    expect(say('Set `{ retries: 2 }` there. It works now.')).toBe('It works now.');
  });

  it('never goes silent because one word is a code name or a branch', () => {
    expect(
      say(
        'You have 33 tasks, mostly about the `RETRY_MODE` flag and bugs in `startRefund` on /start.',
      ),
    ).toBe('You have 33 tasks, mostly about the retry mode flag and bugs in startRefund on start.');
    expect(say('The work is on ak/fix-nw-42-refund, with no pull request yet.')).toBe(
      'The work is on fix nw 42 refund, with no pull request yet.',
    );
    expect(say('Next is Acme / Northwind at 11:30.')).toBe('Next is Acme Northwind at 11:30.');
  });

  it('does not end a sentence at an abbreviation', () => {
    expect(say("Today is only the St. Stephen's Day holiday. Nothing else.")).toBe(
      "Today is only the St. Stephen's Day holiday. Nothing else.",
    );
  });

  it('cuts a long sentence at the end of a clause', () => {
    const tail = Array.from({ length: 40 }, () => 'webhook').join(' ');

    expect(
      say(`Today is free, your next working day has the Harborline review at 10:00; then ${tail}.`),
    ).toBe('Today is free, your next working day has the Harborline review at 10:00.');
  });

  it('keeps short pairs and versions', () => {
    expect(say('Checks (CI/CD) passed on 3/5, and 0.66.7.')).toBe(
      'Checks (CI/CD) passed on 3/5, and 0.66.7.',
    );
  });

  it('says nothing when only code or a list is left', () => {
    expect(say('- one\n- two')).toBeNull();
    expect(say('```\nnpm test\n```')).toBeNull();
    expect(say('')).toBeNull();
  });

  it('never passes 240 characters and never cuts a word', () => {
    const long = Array.from({ length: 80 }, () => 'webhook').join(' ');
    const spoken = say(long) ?? '';

    expect(spoken.length).toBeLessThanOrEqual(240);
    expect(spoken.split(' ').every((word) => word === 'webhook')).toBe(true);
  });

  it('drops a second sentence that does not fit', () => {
    const second = Array.from({ length: 40 }, () => 'webhook').join(' ');

    expect(say(`Checks passed. ${second}.`)).toBe('Checks passed.');
  });

  it('reads the text inside an untrusted block, never its header', () => {
    expect(say(untrustedBlock({ source: 'a session title', text: 'Retry webhooks' }))).toBe(
      'Retry webhooks',
    );
  });
});
