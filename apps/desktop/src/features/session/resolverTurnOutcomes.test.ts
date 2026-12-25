// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { resolverTurnOutcomes } from './resolverTurnOutcomes';

const THREAD_ID = 'PRRT_kwDO123';

describe('resolverTurnOutcomes', () => {
  it.each(['constructor', 'toString', '__proto__'])(
    'reads a verdict on a thread called %s without throwing',
    (threadId) => {
      const resolved = resolverTurnOutcomes({
        assistantText: `<<comment-resolved threadId="${threadId}" commitSha="abc1234">>`,
        previousOutcomes: {},
      });
      expect(Object.entries(resolved.outcomes)).toEqual([
        [threadId, { kind: 'resolved', commitSha: 'abc1234' }],
      ]);

      const wontfix = resolverTurnOutcomes({
        assistantText: `<<comment-wontfix threadId="${threadId}" reason="by design">>`,
        previousOutcomes: {},
      });
      expect(Object.entries(wontfix.outcomes)).toEqual([
        [threadId, { kind: 'wontfix', reason: 'by design' }],
      ]);
    },
  );

  it('attaches a same-turn reply to the outcome it rode in with', () => {
    const { outcomes, markerCount } = resolverTurnOutcomes({
      assistantText: [
        `<<comment-resolved threadId="${THREAD_ID}" commitSha="abc1234">>`,
        `<<comment-reply id="${THREAD_ID}">>done as asked<</comment-reply>>`,
      ].join('\n'),
      previousOutcomes: {},
    });

    expect(outcomes[THREAD_ID]).toEqual({
      kind: 'resolved',
      commitSha: 'abc1234',
      reply: 'done as asked',
    });
    expect(markerCount).toBe(1);
  });

  it('rewrites the reply of a previously settled thread on a reply-only turn', () => {
    const { outcomes, markerCount } = resolverTurnOutcomes({
      assistantText: `<<comment-reply id="${THREAD_ID}">>the reworked reply<</comment-reply>>`,
      previousOutcomes: {
        [THREAD_ID]: { kind: 'resolved', commitSha: 'abc1234', reply: 'the first draft' },
      },
    });

    expect(outcomes[THREAD_ID]).toEqual({
      kind: 'resolved',
      commitSha: 'abc1234',
      reply: 'the reworked reply',
    });
    expect(markerCount).toBe(1);
  });

  it('keeps the previous verdict kind when only the reply is reworked', () => {
    const { outcomes } = resolverTurnOutcomes({
      assistantText: `<<comment-reply id="${THREAD_ID}">>softer wording<</comment-reply>>`,
      previousOutcomes: {
        [THREAD_ID]: { kind: 'wontfix', reason: 'by design', reply: 'blunt wording' },
      },
    });

    expect(outcomes[THREAD_ID]).toEqual({
      kind: 'wontfix',
      reason: 'by design',
      reply: 'softer wording',
    });
  });

  it('drops a reply that has no outcome anywhere to attach to', () => {
    const { outcomes, markerCount } = resolverTurnOutcomes({
      assistantText: `<<comment-reply id="${THREAD_ID}">>orphan<</comment-reply>>`,
      previousOutcomes: {},
    });

    expect(outcomes[THREAD_ID]).toBeUndefined();
    expect(markerCount).toBe(0);
  });

  it.each([
    ['no reply block', ''],
    ['a blank reply block', `\n<<comment-reply id="${THREAD_ID}">>   <</comment-reply>>`],
    ['a reply cut off before its close', `\n<<comment-reply id="${THREAD_ID}">>half a sentence`],
  ])('keeps the commit as a resolved outcome with %s', (_label, tail) => {
    const { turnOutcomes, markerCount } = resolverTurnOutcomes({
      assistantText: `Committed a8c81d9.\n<<comment-resolved threadId="${THREAD_ID}" commitSha="a8c81d9">>${tail}`,
      previousOutcomes: {},
    });

    expect(turnOutcomes[THREAD_ID]).toMatchObject({ kind: 'resolved', commitSha: 'a8c81d9' });
    expect(markerCount).toBeGreaterThan(0);
  });

  it('turns a needs-input marker into a structured question', () => {
    const { questions, turnOutcomes, markerCount } = resolverTurnOutcomes({
      assistantText: `<<needs-input id="${THREAD_ID}" options="Rename it|Alias it" recommended="Alias it">>Rename the export or alias it?<</needs-input>>`,
      previousOutcomes: {},
    });

    expect(questions[THREAD_ID]).toEqual({
      question: 'Rename the export or alias it?',
      options: ['Rename it', 'Alias it'],
      recommended: 'Alias it',
    });
    expect(turnOutcomes[THREAD_ID]).toBeUndefined();
    expect(markerCount).toBe(1);
  });

  it('reports one thread asking while another is fixed in the same turn', () => {
    const other = 'PRRT_kwDO456';
    const { questions, turnOutcomes, markerCount } = resolverTurnOutcomes({
      assistantText: [
        `<<comment-resolved threadId="${other}" commitSha="abc1234">>`,
        `<<needs-input id="${THREAD_ID}" options="a|b">>Which one?<</needs-input>>`,
      ].join('\n'),
      previousOutcomes: {},
    });

    expect(turnOutcomes[other]).toMatchObject({ kind: 'resolved' });
    expect(questions[THREAD_ID]).toMatchObject({ question: 'Which one?' });
    expect(questions[other]).toBeUndefined();
    expect(markerCount).toBe(2);
  });

  it('keeps a commit when the same thread also asks', () => {
    const { questions, turnOutcomes } = resolverTurnOutcomes({
      assistantText: [
        `<<comment-resolved threadId="${THREAD_ID}" commitSha="abc1234">>`,
        `<<needs-input id="${THREAD_ID}" options="a|b">>Which one?<</needs-input>>`,
      ].join('\n'),
      previousOutcomes: {},
    });

    expect(turnOutcomes[THREAD_ID]).toMatchObject({ kind: 'resolved', commitSha: 'abc1234' });
    expect(questions[THREAD_ID]).toBeUndefined();
  });

  it('does not attach a reply to a thread that is asking', () => {
    const { questions, turnOutcomes } = resolverTurnOutcomes({
      assistantText: [
        `<<needs-input id="${THREAD_ID}" options="a|b">>Which one?<</needs-input>>`,
        `<<comment-reply id="${THREAD_ID}">>a premature reply<</comment-reply>>`,
      ].join('\n'),
      previousOutcomes: {
        [THREAD_ID]: { kind: 'resolved', commitSha: 'abc1234', reply: 'older' },
      },
    });

    expect(questions[THREAD_ID]).toMatchObject({ question: 'Which one?' });
    expect(turnOutcomes[THREAD_ID]).toBeUndefined();
  });

  it('leaves untouched threads alone on a reply-only turn', () => {
    const other = 'PRRT_kwDO456';
    const { outcomes } = resolverTurnOutcomes({
      assistantText: `<<comment-reply id="${THREAD_ID}">>new reply<</comment-reply>>`,
      previousOutcomes: {
        [THREAD_ID]: { kind: 'resolved', commitSha: 'abc1234', reply: 'old' },
        [other]: { kind: 'analyzed', reply: 'analysis' },
      },
    });

    expect(outcomes[other]).toEqual({ kind: 'analyzed', reply: 'analysis' });
  });

  it('keeps needs-run per thread in a batch where another thread was fixed', () => {
    const broad = 'PRRT_kwDO456';
    const { turnOutcomes, needsRun, markerCount } = resolverTurnOutcomes({
      assistantText: [
        `<<comment-resolved threadId="${THREAD_ID}" commitSha="abc1234">>`,
        `<<comment-reply id="${THREAD_ID}">>renamed as asked<</comment-reply>>`,
        `<<comment-needs-run threadId="${broad}" reason="It touches the ledger layout and the payouts route.">>`,
      ].join('\n'),
      previousOutcomes: {},
    });

    expect(turnOutcomes[THREAD_ID]).toMatchObject({ kind: 'resolved', reply: 'renamed as asked' });
    expect(turnOutcomes[broad]).toBeUndefined();
    expect(needsRun).toEqual({ [broad]: 'It touches the ledger layout and the payouts route.' });
    expect(markerCount).toBe(2);
  });

  it('lets a real outcome or a question on the same thread win over needs-run', () => {
    const asking = 'PRRT_kwDO789';
    const { needsRun, turnOutcomes, questions } = resolverTurnOutcomes({
      assistantText: [
        `<<comment-resolved threadId="${THREAD_ID}" commitSha="abc1234">>`,
        `<<comment-needs-run threadId="${THREAD_ID}" reason="bigger">>`,
        `<<needs-input id="${asking}" options="a|b">>Which one?<</needs-input>>`,
        `<<comment-needs-run threadId="${asking}" reason="bigger">>`,
      ].join('\n'),
      previousOutcomes: {},
    });

    expect(turnOutcomes[THREAD_ID]).toMatchObject({ kind: 'resolved' });
    expect(questions[asking]).toMatchObject({ question: 'Which one?' });
    expect(needsRun).toEqual({});
  });
});
