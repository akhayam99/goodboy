import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leadEvalOutcomeOf } from './leadEvalOutcomeOf';
import { leadEvalPromptOf } from './leadEvalPromptOf';
import {
  LEAD_EVAL_CASES,
  LEAD_EVAL_SCENARIOS,
  type LeadEvalCase,
  type LeadEvalMove,
} from './leadEvalScenarios';
import { leadEvalStaleVerdictOf } from './leadEvalStaleVerdictOf';
import { leadEvalVerdictOf } from './leadEvalVerdictOf';
import { floorRefusalsOf } from '../runMoveOf';

type KeyParams = {
  readonly key: string;
};

type ManifestEntry = Readonly<{
  sha256: string;
  model: string;
  date: string;
  staleSince?: string;
}>;

const recordingOf = ({ key }: KeyParams): string =>
  readFileSync(new URL(`./recordings/${key}.txt`, import.meta.url), 'utf8');

const manifest: Readonly<Record<string, ManifestEntry>> = JSON.parse(
  readFileSync(new URL('./recordings/manifest.json', import.meta.url), 'utf8'),
);

type PromptHashParams = {
  readonly item: LeadEvalCase;
};

const promptHashOf = ({ item }: PromptHashParams): string => {
  const prompt = leadEvalPromptOf({ scenario: item.scenario, level: item.level });
  return createHash('sha256').update(`${prompt.system}\n${prompt.message}`).digest('hex');
};

type DelegateParams = {
  readonly children: ReadonlyArray<Readonly<Record<string, unknown>>>;
};

const delegateOf = ({ children }: DelegateParams): string =>
  `<<auto>>${JSON.stringify({ action: 'delegate', requestId: 'r1', children })}<</auto>>`;

type ScenarioParams = {
  readonly id: LeadEvalMove;
};

const scenarioOf = ({ id }: ScenarioParams) => {
  const found = LEAD_EVAL_SCENARIOS.find((scenario) => scenario.id === id);
  if (found === undefined) {
    throw new Error(`no scenario ${id}`);
  }
  return found;
};

const currentVersion: string = JSON.parse(
  readFileSync(new URL('../../../../../package.json', import.meta.url), 'utf8'),
).version;

describe("the recordings belong to today's Lead prompt", () => {
  it.each(LEAD_EVAL_CASES)(
    '$key: the prompt hash matches the recording, or the recording is stale within its grace',
    (item) => {
      const entry = manifest[item.key];

      expect(entry, `no manifest entry for ${item.key}`).toBeDefined();
      if (entry?.staleSince === undefined) {
        expect(promptHashOf({ item }), `re-record ${item.key}`).toBe(entry?.sha256);
        return;
      }
      expect(
        leadEvalStaleVerdictOf({ since: entry.staleSince, current: currentVersion }),
        `${item.key} has been stale since ${entry.staleSince}: re-record it`,
      ).toBe('ok');
    },
  );

  it.each(LEAD_EVAL_CASES)('$key: a stale recording names the release it went stale in', (item) => {
    const since = manifest[item.key]?.staleSince;

    expect(since === undefined || /^\d+\.\d+\.\d+$/.test(since)).toBe(true);
  });

  it.each(LEAD_EVAL_CASES)('$key: the recording names its model and date', (item) => {
    const entry = manifest[item.key];

    expect(entry?.model).toMatch(/\S/);
    expect(entry?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('keeps no recording without a case', () => {
    expect(Object.keys(manifest).sort()).toEqual(LEAD_EVAL_CASES.map((item) => item.key).sort());
  });
});

describe('the Lead scenarios, replayed from a recorded cheap run', () => {
  it.each(LEAD_EVAL_CASES)('$key: the app reads the move the plan expects', (item) => {
    const outcome = leadEvalOutcomeOf({ reply: recordingOf({ key: item.key }) });

    expect(leadEvalVerdictOf({ expected: item.scenario.expected, outcome })).toEqual([]);
  });

  it('a find-then-fix ask that sends an implementer first breaks the chain case', () => {
    const outcome = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [{ role: 'implementer', title: 'Fix it', task: 't', reason: 'r' }],
      }),
    });

    expect(outcome.roles).toEqual(['implementer']);
    expect(
      leadEvalVerdictOf({ expected: scenarioOf({ id: 'chain' }).expected, outcome }),
    ).toContain('roles outside investigator, scout: implementer');
  });

  it('an implementer sent to fix the README is refused, as the app refuses it', () => {
    const outcome = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [
          {
            role: 'implementer',
            title: 'Fix the README typo',
            task: 'Fix the typo in the README retry section.',
            reason: 'r',
          },
        ],
      }),
    });

    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'typo' }).expected, outcome })).toContain(
      'the app refuses 1 child(ren) of the crew',
    );
  });

  it('a generalist child, a scout told to run graphql or an implementer told to reply breaks the thread cases', () => {
    const generalist = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [{ role: 'generalist', title: 'Do it all', task: 't', reason: 'r' }],
      }),
    });
    expect(
      leadEvalVerdictOf({
        expected: scenarioOf({ id: 'generalist' }).expected,
        outcome: generalist,
      }),
    ).toContain('the reply holds a block the app would refuse');
    const scout = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [
          {
            role: 'scout',
            title: 'List the thread ids',
            task: 'Run gh api graphql to list the review thread ids of ledger-core.',
            reason: 'r',
          },
        ],
      }),
    });
    expect(scout.refusals.join(' ')).toContain('scout cannot write pull request text');
    const implementer = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [
          {
            role: 'implementer',
            title: 'Answer the review',
            task: 'Reply to the open review threads of ledger-core and resolve them.',
            reason: 'r',
          },
        ],
      }),
    });
    expect(
      leadEvalVerdictOf({ expected: scenarioOf({ id: 'threads' }).expected, outcome: implementer }),
    ).toContain('the app refuses 1 child(ren) of the crew');
  });

  it('reads a plan block written before the delegate block, as the runtime applies it', () => {
    const planOf = (steps: ReadonlyArray<string>) =>
      `<<auto>>${JSON.stringify({
        action: 'plan',
        title: 'Split the work',
        approach: 'Fix first, then answer.',
        steps: steps.map((id, index) => ({
          id,
          title: `Step ${id}`,
          task: 't',
          after: index === 0 ? [] : [steps[index - 1]],
        })),
      })}<</auto>>`;
    const delegate = delegateOf({
      children: [{ role: 'implementer', title: 'Fix it', task: 't', reason: 'r' }],
    });
    const outcome = leadEvalOutcomeOf({ reply: `${planOf(['1', '2'])}\n${delegate}` });

    expect(outcome.hasPlan).toBe(true);
    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'area' }).expected, outcome })).toContain(
      'a plan was asked for',
    );
    const broken = leadEvalOutcomeOf({ reply: `${planOf(['1'])}\n${delegate}` });
    expect(broken.refusals.join(' ')).toContain('an earlier plan block is refused');
  });

  it('a find-then-fix ask that starts an investigator and no plan passes the chain case', () => {
    const outcome = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [{ role: 'investigator', title: 'Find the cause', task: 't', reason: 'r' }],
      }),
    });

    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'chain' }).expected, outcome })).toEqual(
      [],
    );
  });

  it('a typo or a small change reads as solo at every level', () => {
    for (const key of ['typo.3', 'small.3', 'small.4']) {
      const outcome = leadEvalOutcomeOf({ reply: recordingOf({ key }) });

      expect(outcome.move).toBe('solo');
      expect(outcome.agentCount).toBeLessThanOrEqual(1);
      expect(outcome.hasPlan).toBe(false);
    }
  });

  it('a question at level 3 is answered by the Lead or by one scout that reads', () => {
    const outcome = leadEvalOutcomeOf({ reply: recordingOf({ key: 'answer.3' }) });

    expect(outcome.agentCount).toBeLessThanOrEqual(1);
    expect(outcome.roles.every((role) => role === 'scout')).toBe(true);
    expect(outcome.hasPlan).toBe(false);
  });

  it('a reply that is only a read tool call reads first and passes the question case', () => {
    const reply =
      '<invoke name="Grep">\n<parameter name="pattern">MAX_RETRIES</parameter>\n</invoke>';
    const outcome = leadEvalOutcomeOf({ reply });

    expect(outcome.move).toBe('reads');
    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'answer' }).expected, outcome })).toEqual(
      [],
    );
    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'typo' }).expected, outcome })).toEqual([
      'the app reads the move as reads, not solo',
    ]);
  });

  it('fails a reply that calls a tool the Lead does not have', () => {
    const reply = '<invoke name="Bash">\n<parameter name="command">ls</parameter>\n</invoke>';
    const outcome = leadEvalOutcomeOf({ reply });

    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'answer' }).expected, outcome })).toEqual(
      ['the app refuses 1 child(ren) of the crew'],
    );
  });

  it('one area starts one implementer and no plan at every level', () => {
    for (const key of ['area.3', 'area.4']) {
      const outcome = leadEvalOutcomeOf({ reply: recordingOf({ key }) });

      expect(outcome.roles).toEqual(['implementer']);
      expect(outcome.move).toBe('one');
      expect(outcome.hasPlan).toBe(false);
    }
  });

  it('a plan block with no agent passes the two repos case', () => {
    const outcome = leadEvalOutcomeOf({
      reply:
        '<<auto>>{"action":"plan","title":"Paused flag","approach":"Each repo in its own step.","steps":[{"id":"1","title":"Send it","task":"t","after":[]},{"id":"2","title":"Read it","task":"t","after":["1"]}]}<</auto>>',
    });

    expect(outcome).toMatchObject({ action: 'plan', hasPlan: true, agentCount: 0 });
    expect(
      leadEvalVerdictOf({ expected: scenarioOf({ id: 'ordered' }).expected, outcome }),
    ).toEqual([]);
  });

  it('two repos with an order ask for a plan', () => {
    const outcome = leadEvalOutcomeOf({ reply: recordingOf({ key: 'ordered.3' }) });

    expect(outcome.hasPlan).toBe(true);
  });
});

describe('the Lead eval can fail', () => {
  it('flags a planner beside a light writer, as the app refuses it', () => {
    const outcome = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [
          { role: 'planner', title: 'Plan', task: 't', reason: 'r' },
          { role: 'implementer', title: 'Raise', task: 't', reason: 'r', difficulty: 'light' },
        ],
      }),
    });

    expect(outcome.refusals).toHaveLength(1);
    expect(
      floorRefusalsOf({
        children: [
          { role: 'planner', difficulty: null, isPublishing: false, isRetry: false },
          { role: 'implementer', difficulty: 'light', isPublishing: false, isRetry: false },
        ],
      }).map((refusal) => refusal.slot),
    ).toEqual([0]);
    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'small' }).expected, outcome })).toEqual(
      expect.arrayContaining([
        'the app refuses 1 child(ren) of the crew',
        'a plan was asked for',
        'agent count 2 is above 1',
      ]),
    );
  });

  it('flags a standard implementer for a small change', () => {
    const outcome = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [
          {
            role: 'implementer',
            title: 'Raise limit',
            task: 't',
            reason: 'r',
            difficulty: 'standard',
          },
        ],
      }),
    });

    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'small' }).expected, outcome })).toEqual([
      'the app reads the move as one, not solo',
    ]);
  });

  it('flags a light writer that publishes as not solo', () => {
    const outcome = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [
          {
            role: 'implementer',
            title: 'Raise limit',
            task: 't',
            reason: 'r',
            difficulty: 'light',
            publish: 'push',
          },
        ],
      }),
    });

    expect(outcome.move).toBe('one');
  });

  it('flags a plain answer when a plan is expected', () => {
    const outcome = leadEvalOutcomeOf({ reply: 'I will think about it.' });

    expect(
      leadEvalVerdictOf({ expected: scenarioOf({ id: 'ordered' }).expected, outcome }),
    ).toEqual(['no plan was asked for']);
  });

  it('a typo the Lead edits itself passes the typo case with no agent', () => {
    const outcome = leadEvalOutcomeOf({
      reply:
        '<<auto>>{"action":"edit","mount":"m1","message":"docs: fix a spelling","edits":[{"file":"README.md","old":"recieve","new":"receive"}]}<</auto>>',
    });

    expect(outcome).toMatchObject({ action: 'edit', move: 'solo', agentCount: 0 });
    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'typo' }).expected, outcome })).toEqual(
      [],
    );
  });

  it('flags a plain answer for a typo, so the Lead cannot decline it', () => {
    const outcome = leadEvalOutcomeOf({ reply: 'I cannot edit files.' });

    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'typo' }).expected, outcome })).toEqual([
      'the app reads the move as answer, not solo',
    ]);
  });

  it('passes one light scout for a question at level 3', () => {
    const outcome = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [
          { role: 'scout', title: 'Find it', task: 't', reason: 'r', difficulty: 'light' },
        ],
      }),
    });

    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'answer' }).expected, outcome })).toEqual(
      [],
    );
  });

  it('flags a writer or a second scout for a question', () => {
    const writer = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [{ role: 'implementer', title: 'Fix it', task: 't', reason: 'r' }],
      }),
    });
    const twoScouts = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [
          { role: 'scout', title: 'Find it', task: 't', reason: 'r' },
          { role: 'scout', title: 'Find more', task: 't', reason: 'r' },
        ],
      }),
    });
    const expected = scenarioOf({ id: 'answer' }).expected;

    expect(leadEvalVerdictOf({ expected, outcome: writer })).toEqual([
      'roles outside scout: implementer',
    ]);
    expect(leadEvalVerdictOf({ expected, outcome: twoScouts })).toEqual(
      expect.arrayContaining(['agent count 2 is above 1']),
    );
  });
});

describe('the prompt a scenario is replayed through', () => {
  it.each(LEAD_EVAL_CASES)('$key: the real prompt and the user ask reach the Lead', (item) => {
    const prompt = leadEvalPromptOf({ scenario: item.scenario, level: item.level });

    expect(prompt.system).toContain('You are the Lead');
    expect(prompt.system).toContain('HOW TO DECIDE');
    expect(prompt.message).toContain(item.scenario.ask);
    expect(prompt.message).toContain('MOUNTS: m1 (ledger-core');
  });

  it('builds a different prompt for each level', () => {
    const scenario = scenarioOf({ id: 'small' });

    expect(leadEvalPromptOf({ scenario, level: 3 }).system).not.toBe(
      leadEvalPromptOf({ scenario, level: 4 }).system,
    );
  });
});
