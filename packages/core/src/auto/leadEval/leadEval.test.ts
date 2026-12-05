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
        leadEvalStaleVerdictOf({ key: item.key, since: entry.staleSince, current: currentVersion }),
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
  it.each(LEAD_EVAL_CASES.filter((item) => item.scenario.knownGap === null))(
    '$key: the app reads the move the plan expects',
    (item) => {
      const outcome = leadEvalOutcomeOf({ reply: recordingOf({ key: item.key }) });

      expect(leadEvalVerdictOf({ expected: item.scenario.expected, outcome })).toEqual([]);
    },
  );

  it.each(LEAD_EVAL_CASES.filter((item) => item.scenario.knownGap !== null))(
    '$key: known gap, the move the plan expects is not reached yet',
    (item) => {
      const outcome = leadEvalOutcomeOf({ reply: recordingOf({ key: item.key }) });

      expect(leadEvalVerdictOf({ expected: item.scenario.expected, outcome })).not.toEqual([]);
    },
  );

  it('a find-then-fix ask that sends an implementer first breaks the chain case', () => {
    const outcome = leadEvalOutcomeOf({ reply: recordingOf({ key: 'chain.plan' }) });

    expect(outcome.roles).toEqual(['implementer']);
    expect(
      leadEvalVerdictOf({ expected: scenarioOf({ id: 'chain' }).expected, outcome }),
    ).toContain('roles outside investigator, scout: implementer');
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
    for (const key of ['typo.plan', 'small.plan', 'small.run']) {
      const outcome = leadEvalOutcomeOf({ reply: recordingOf({ key }) });

      expect(outcome.move).toBe('solo');
      expect(outcome.agentCount).toBe(1);
      expect(outcome.hasPlan).toBe(false);
    }
  });

  it('a question starts no agent', () => {
    const outcome = leadEvalOutcomeOf({ reply: recordingOf({ key: 'answer.plan' }) });

    expect(outcome).toMatchObject({ move: 'answer', agentCount: 0, hasPlan: false });
  });

  it('one area starts one implementer and no plan at every level', () => {
    for (const key of ['area.plan', 'area.run']) {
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
    const outcome = leadEvalOutcomeOf({ reply: recordingOf({ key: 'ordered.plan' }) });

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

  it('flags a scout for a question', () => {
    const outcome = leadEvalOutcomeOf({
      reply: delegateOf({
        children: [
          { role: 'scout', title: 'Find it', task: 't', reason: 'r', difficulty: 'light' },
        ],
      }),
    });

    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'answer' }).expected, outcome })).toEqual(
      expect.arrayContaining(['agent count 1 is above 0']),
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

    expect(leadEvalPromptOf({ scenario, level: 'plan' }).system).not.toBe(
      leadEvalPromptOf({ scenario, level: 'run' }).system,
    );
  });
});
