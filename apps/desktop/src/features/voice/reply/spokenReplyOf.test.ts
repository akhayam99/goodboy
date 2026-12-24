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

  it('skips a sentence with a path, a link, a file or code', () => {
    expect(
      say(
        'It is in apps/ledger-core/src. See https://acme.test/runs. Open retry.ts first. Call `send()` twice. It works now.',
      ),
    ).toBe('It works now.');
  });

  it('keeps short pairs and versions', () => {
    expect(say('CI/CD passed on 3/5 and 0.66.7.')).toBe('CI/CD passed on 3/5 and 0.66.7.');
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

  it('stays fast on a long line of marks', () => {
    const started = performance.now();
    say('['.repeat(20_000) + '_'.repeat(20_000));

    expect(performance.now() - started).toBeLessThan(1_000);
  });
});
