import { describe, expect, it } from 'vitest';
import { parseDelegateSpec } from './delegateSpec';
import { parseAutoBlock, parseAutoCloseBlocks, parseAutoMountBlocks } from './autoBlock';

const CHILD = { role: 'scout', task: 'Find the retry limit.', reason: 'Reading code.' };

const block = (json: unknown): string => `<<auto>>${JSON.stringify(json)}<</auto>>`;

describe('parseAutoBlock', () => {
  it('returns none for a plain answer', () => {
    expect(parseAutoBlock({ text: 'The limit is 3 retries, set in ledger-core.' })).toEqual({
      kind: 'none',
    });
    expect(parseAutoBlock({ text: '' })).toEqual({ kind: 'none' });
  });

  it('reads a delegate block with its request id and the children as a spec', () => {
    const outcome = parseAutoBlock({
      text: `I will ask a scout.\n${block({ action: 'delegate', requestId: 'r1', children: [CHILD] })}`,
    });

    expect(outcome.kind).toBe('block');
    if (outcome.kind !== 'block' || outcome.block.action !== 'delegate') {
      throw new Error('expected a delegate block');
    }
    expect(outcome.block.requestId).toBe('r1');
    expect(parseDelegateSpec({ text: outcome.block.spec }).kind).toBe('ok');
  });

  it('leaves the request id empty when none is written, for the caller to derive', () => {
    const outcome = parseAutoBlock({ text: block({ action: 'delegate', children: [CHILD] }) });

    expect(outcome).toMatchObject({
      kind: 'block',
      block: { action: 'delegate', requestId: null },
    });
  });

  it('reads an answer block', () => {
    expect(
      parseAutoBlock({
        text: block({ action: 'answer', delegation: 'd1', question: 'q1', text: 'Use the cache.' }),
      }),
    ).toEqual({
      kind: 'block',
      block: {
        action: 'answer',
        delegation: 'd1',
        question: 'q1',
        text: 'Use the cache.',
        artifact: null,
      },
    });
  });

  it('reads the artifact an answer hands over', () => {
    expect(
      parseAutoBlock({
        text: block({
          action: 'answer',
          delegation: 'd1',
          question: 'q1',
          text: 'See the report.',
          artifact: 'artifact-1',
        }),
      }),
    ).toMatchObject({ kind: 'block', block: { action: 'answer', artifact: 'artifact-1' } });
  });

  it('reads a finish block', () => {
    expect(parseAutoBlock({ text: block({ action: 'finish', summary: 'All done.' }) })).toEqual({
      kind: 'block',
      block: { action: 'finish', summary: 'All done.' },
    });
  });

  it('reads a release block and needs its delegation and reason', () => {
    expect(
      parseAutoBlock({
        text: block({ action: 'release', delegation: 'd1', reason: 'Covered by the planner.' }),
      }),
    ).toEqual({
      kind: 'block',
      block: { action: 'release', delegation: 'd1', reason: 'Covered by the planner.' },
    });
    expect(parseAutoBlock({ text: block({ action: 'release', delegation: 'd1' }) }).kind).toBe(
      'invalid',
    );
  });

  it('reads a message block and refuses one over 2,000 characters', () => {
    expect(
      parseAutoBlock({
        text: block({ action: 'message', delegation: 'd1', text: 'Also read notify-relay.' }),
      }),
    ).toEqual({
      kind: 'block',
      block: { action: 'message', delegation: 'd1', text: 'Also read notify-relay.' },
    });
    expect(
      parseAutoBlock({
        text: block({ action: 'message', delegation: 'd1', text: 'x'.repeat(2_001) }),
      }).kind,
    ).toBe('invalid');
    expect(parseAutoBlock({ text: block({ action: 'message', text: 'hi' }) }).kind).toBe('invalid');
  });

  it('reads a stop block and needs its delegation and reason', () => {
    expect(
      parseAutoBlock({
        text: block({ action: 'stop', delegation: 'd1', reason: 'The planner already covers it.' }),
      }),
    ).toEqual({
      kind: 'block',
      block: { action: 'stop', delegation: 'd1', reason: 'The planner already covers it.' },
    });
    expect(parseAutoBlock({ text: block({ action: 'stop', delegation: 'd1' }) }).kind).toBe(
      'invalid',
    );
  });

  it('reads a close block and names the shape when it is wrong', () => {
    expect(
      parseAutoBlock({
        text: block({ action: 'close', target: 'd1', as: 'skipped', reason: 'Not needed.' }),
      }),
    ).toEqual({
      kind: 'block',
      block: { action: 'close', target: 'd1', as: 'skipped', reason: 'Not needed.' },
    });
    const wrong = parseAutoBlock({ text: block({ action: 'close', target: 'd1', as: 'gone' }) });
    expect(wrong).toMatchObject({ kind: 'invalid' });
    expect(wrong.kind === 'invalid' ? wrong.reason : '').toContain('"as":"done|skipped|discarded"');
  });

  it('reads the close blocks written before the last block, and leaves the last to parseAutoBlock', () => {
    const closeScout = { action: 'close', target: 'd-scout', as: 'done', reason: 'Not needed.' };
    const dropPlan = { action: 'close', target: 'plan-1', as: 'discarded', reason: 'Replaced.' };
    const text = `I tidy up.\n${block(closeScout)}\n${block(dropPlan)}\n${block({ action: 'delegate', children: [CHILD] })}`;

    expect(parseAutoCloseBlocks({ text })).toEqual([
      { kind: 'block', block: { ...closeScout } },
      { kind: 'block', block: { ...dropPlan } },
    ]);
    expect(parseAutoBlock({ text })).toMatchObject({
      kind: 'block',
      block: { action: 'delegate' },
    });
    expect(parseAutoCloseBlocks({ text: block(closeScout) })).toEqual([]);
  });

  it('reads the mount blocks that come before the last block', () => {
    const mountOf = (branch: string) => ({
      action: 'mount',
      project: 'ledger-core',
      branch,
      reason: 'The user asked for it.',
    });
    const text = [mountOf('ak/export-totals'), mountOf('ak/retry-cap'), mountOf('ak/audit-log')]
      .map((json) => block(json))
      .join('\n');

    expect(parseAutoMountBlocks({ text })).toMatchObject([
      { kind: 'block', block: { action: 'mount', branch: 'ak/export-totals' } },
      { kind: 'block', block: { action: 'mount', branch: 'ak/retry-cap' } },
    ]);
    expect(parseAutoBlock({ text })).toMatchObject({ block: { branch: 'ak/audit-log' } });
    expect(parseAutoMountBlocks({ text: block(mountOf('ak/retry-cap')) })).toEqual([]);
  });

  it('is invalid for an unknown action, a missing field and a non-object', () => {
    expect(parseAutoBlock({ text: block({ action: 'status' }) }).kind).toBe('invalid');
    expect(parseAutoBlock({ text: block({ action: 'delegate' }) }).kind).toBe('invalid');
    expect(parseAutoBlock({ text: block({ action: 'answer', delegation: 'd1' }) }).kind).toBe(
      'invalid',
    );
    expect(parseAutoBlock({ text: block({ action: 'finish', summary: '  ' }) }).kind).toBe(
      'invalid',
    );
    expect(
      parseAutoBlock({ text: block({ action: 'delegate', requestId: 4, children: [] }) }).kind,
    ).toBe('invalid');
    expect(parseAutoBlock({ text: '<<auto>>[1,2]<</auto>>' }).kind).toBe('invalid');
  });

  it('is invalid for malformed JSON and for an empty or unclosed block with no object', () => {
    expect(parseAutoBlock({ text: '<<auto>>{"action": "delegate", <</auto>>' }).kind).toBe(
      'invalid',
    );
    expect(parseAutoBlock({ text: '<<auto>><</auto>>' }).kind).toBe('invalid');
    expect(parseAutoBlock({ text: 'Working on it <<auto>>' }).kind).toBe('invalid');
  });

  it('takes the last complete block when there are two', () => {
    const text = `${block({ action: 'finish', summary: 'first' })}\nWait, no.\n${block({ action: 'finish', summary: 'second' })}`;

    expect(parseAutoBlock({ text })).toEqual({
      kind: 'block',
      block: { action: 'finish', summary: 'second' },
    });
  });

  it('prefers a complete block over a later unclosed mention', () => {
    const text = `${block({ action: 'finish', summary: 'done' })}\nThe format is <<auto>> then JSON.`;

    expect(parseAutoBlock({ text })).toEqual({
      kind: 'block',
      block: { action: 'finish', summary: 'done' },
    });
  });

  it('ignores text after the block', () => {
    const text = `${block({ action: 'finish', summary: 'done' })}\n\nLet me know if you want more.`;

    expect(parseAutoBlock({ text }).kind).toBe('block');
  });

  it('strips code fences inside the block', () => {
    const text = `<<auto>>\n\`\`\`json\n${JSON.stringify({ action: 'finish', summary: 'ok' })}\n\`\`\`\n<</auto>>`;

    expect(parseAutoBlock({ text }).kind).toBe('block');
  });

  it('escapes raw line breaks inside strings', () => {
    const text = '<<auto>>{"action":"finish","summary":"line one\nline two"}<</auto>>';

    expect(parseAutoBlock({ text })).toMatchObject({
      kind: 'block',
      block: { summary: 'line one\nline two' },
    });
  });

  it('reads a mount block with the branch exactly as the user wrote it', () => {
    const outcome = parseAutoBlock({
      text: block({
        action: 'mount',
        project: 'ledger-core',
        branch: 'ak/feat-new-explore',
        reason: 'Worktree asked by the user.',
      }),
    });

    expect(outcome).toEqual({
      kind: 'block',
      block: {
        action: 'mount',
        project: 'ledger-core',
        branch: 'ak/feat-new-explore',
        reason: 'Worktree asked by the user.',
      },
    });
  });

  it('refuses a mount block without a reason or with an unsafe branch', () => {
    const noReason = parseAutoBlock({ text: block({ action: 'mount', project: 'ledger-core' }) });
    const badBranch = parseAutoBlock({
      text: block({ action: 'mount', project: 'ledger-core', branch: '--force', reason: 'x' }),
    });

    expect(noReason.kind).toBe('invalid');
    expect(badBranch.kind).toBe('invalid');
  });

  it('parses an approve block that names the plan, the version and the message', () => {
    const outcome = parseAutoBlock({
      text: block({ action: 'approve', artifact: 'plan-1', revision: 3, message: 'outbox-9' }),
    });

    expect(outcome).toEqual({
      kind: 'block',
      block: { action: 'approve', artifact: 'plan-1', revision: 3, message: 'outbox-9' },
    });
  });

  it.each([
    ['no message', { action: 'approve', artifact: 'plan-1', revision: 3 }],
    ['no plan', { action: 'approve', revision: 3, message: 'outbox-9' }],
    ['no version', { action: 'approve', artifact: 'plan-1', message: 'outbox-9' }],
    [
      'a fractional version',
      { action: 'approve', artifact: 'plan-1', revision: 1.5, message: 'm' },
    ],
    ['a version as text', { action: 'approve', artifact: 'plan-1', revision: '3', message: 'm' }],
  ])('refuses an approve block with %s', (_name, fields) => {
    expect(parseAutoBlock({ text: block(fields) }).kind).toBe('invalid');
  });

  it('falls back to the last brace when the close marker is missing', () => {
    const text = `<<auto>>${JSON.stringify({ action: 'finish', summary: 'ok' })}\nbye`;

    expect(parseAutoBlock({ text }).kind).toBe('block');
  });
});
