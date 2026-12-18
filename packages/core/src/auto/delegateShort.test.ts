import { describe, expect, it } from 'vitest';
import { parseAutoBlock } from './autoBlock';
import { AUTO_JOBS } from './jobs';
import { parseDelegateSpec } from './delegateSpec';
import { repairedJsonOf } from './repairedJsonOf';

const blockOf = (fields: unknown): string => `<<auto>>${JSON.stringify(fields)}<</auto>>`;

const specOf = (text: string) => {
  const parsed = parseAutoBlock({ text });
  if (parsed.kind !== 'block' || parsed.block.action !== 'delegate') {
    throw new Error(`expected a delegate block, got ${parsed.kind}`);
  }
  return parseDelegateSpec({ text: parsed.block.spec });
};

describe('the short delegate block', () => {
  it.each(AUTO_JOBS)('starts the %s job from job, area, brief and done-when', (job) => {
    const outcome = specOf(
      blockOf({
        action: 'delegate',
        requestId: 'r1',
        children: [
          {
            job,
            area: 'payments-api',
            brief: 'Cover the refund path.',
            'done-when': 'The refund path is covered.',
          },
        ],
      }),
    );

    expect(outcome).toMatchObject({
      kind: 'ok',
      children: [
        {
          role: job,
          mount: 'payments-api',
          task: 'Cover the refund path.',
          doneWhen: 'The refund path is covered.',
          model: null,
        },
      ],
    });
  });

  it('keeps the optional model of the fifth field', () => {
    const outcome = specOf(
      blockOf({
        action: 'delegate',
        children: [{ job: 'tester', area: 'ledger-core', brief: 'Add a test.', model: 'sonnet' }],
      }),
    );

    expect(outcome).toMatchObject({ kind: 'ok', children: [{ role: 'tester', model: 'sonnet' }] });
  });

  it('still starts a legacy long block with every old field', () => {
    const outcome = specOf(
      blockOf({
        action: 'delegate',
        requestId: 'r2',
        children: [
          {
            role: 'implementer',
            title: 'Fix the retry limit',
            task: 'Raise the retry limit in notify-relay.',
            reason: 'The limit is too low.',
            roleReason: 'It changes code.',
            area: 'notify-relay',
            weight: 'light',
            effort: 'high',
            doneWhen: 'The limit is 5 and the tests pass.',
            expected: 'A summary.',
            artifacts: ['report-1'],
            taskType: 'fix',
            facts: ['mount-1'],
            decisions: ['D1'],
            step: '2',
          },
        ],
      }),
    );

    expect(outcome).toMatchObject({
      kind: 'ok',
      children: [
        {
          role: 'implementer',
          title: 'Fix the retry limit',
          mount: 'notify-relay',
          difficulty: 'light',
          effort: 'high',
          artifactIds: ['report-1'],
          step: '2',
        },
      ],
    });
  });

  it('starts one child written flat, with no children list', () => {
    const outcome = specOf(
      blockOf({ action: 'delegate', job: 'scout', area: 'Harborline', brief: 'Read the router.' }),
    );

    expect(outcome).toMatchObject({
      kind: 'ok',
      children: [{ role: 'scout', mount: 'Harborline', task: 'Read the router.' }],
    });
  });
});

describe('continue on an existing child', () => {
  it('continues the named agent with a brief and ignores the other fields, without refusing', () => {
    for (const key of ['continue', 'retryOf']) {
      const outcome = parseDelegateSpec({
        text: JSON.stringify({
          children: [
            {
              [key]: 'd1',
              brief: 'Rebase again and run the checks.',
              artifacts: ['report-1'],
              weight: 'heavy',
              job: 'tester',
            },
          ],
        }),
      });

      expect(outcome).toMatchObject({
        kind: 'ok',
        children: [
          {
            retryOf: 'd1',
            task: 'Rebase again and run the checks.',
            role: null,
            difficulty: null,
            artifactIds: [],
            notes: [expect.stringContaining('were ignored')],
          },
        ],
      });
    }
  });

  it('continues with no new brief', () => {
    const outcome = parseDelegateSpec({ text: JSON.stringify([{ continue: 'd1' }]) });

    expect(outcome).toMatchObject({ kind: 'ok', children: [{ retryOf: 'd1', task: '' }] });
  });
});

describe('a tolerant parse repairs and does not refuse', () => {
  it('drops trailing commas and a code fence around the block', () => {
    const text = [
      '<<auto>>```json',
      '{"action":"delegate","children":[{"job":"scout","brief":"Read it.",},],}',
      '```<</auto>>',
    ].join('\n');

    expect(specOf(text)).toMatchObject({ kind: 'ok', children: [{ role: 'scout' }] });
  });

  it('repairs a spec text with trailing commas', () => {
    const outcome = parseDelegateSpec({
      text: '{"children":[{"job":"docs","brief":"Update the guide.",}]}',
    });

    expect(outcome).toMatchObject({ kind: 'ok', children: [{ role: 'docs' }] });
  });

  it('keeps a comma that sits inside a string', () => {
    expect(repairedJsonOf({ value: '{"a":"x,}","b":[1,2,],}' })).toBe('{"a":"x,}","b":[1,2]}');
  });

  it('starts a misspelt, an unknown and a missing job and says so, never refusing', () => {
    const outcome = specOf(
      blockOf({
        action: 'delegate',
        children: [
          { job: 'implmenter', brief: 'a' },
          { job: 'wizard', brief: 'b' },
          { brief: 'c' },
        ],
      }),
    );

    expect(outcome).toMatchObject({
      kind: 'ok',
      refused: [],
      children: [{ role: 'implementer' }, { role: 'scout' }, { role: 'scout' }],
    });
  });

  it('starts the good children when one child has no brief', () => {
    const outcome = specOf(
      blockOf({
        action: 'delegate',
        children: [
          { job: 'scout', brief: 'Read the router.' },
          { job: 'tester' },
          { job: 'docs', brief: 'Update the guide.' },
        ],
      }),
    );

    expect(outcome).toMatchObject({
      kind: 'ok',
      slots: [0, 2],
      children: [{ role: 'scout' }, { role: 'docs' }],
      refused: [{ slot: 1, code: 'spec_invalid' }],
    });
  });
});
