import { describe, expect, it } from 'vitest';
import { autoCapabilityTable } from './capabilityTable';
import { AUTO_RESTART_NOTICE } from './delivery';
import { composeAnswerKickoff, composeDelegationKickoff } from './kickoff';
import { LEGACY_GATE_TEXTS } from './legacyGateTexts';
import { NO_MOUNTS_LINE } from './mountsLine';
import { buildAutoSystemPrompt } from './prompt';
import { publishTextOf, type ResultPublish } from './publish';
import { READING_ORDER_RULE } from './readingOrderRule';
import { AUTO_REFUSAL_TEXT } from './refusalText';
import { AUTO_REFUSAL_USER_REASON } from './refusalUserReason';
import { AUTO_DELEGATION_ROLES } from './roles';
import { rerouteHintOf, roleLacksCapabilityMessage } from './roleTools';

const THIRD_PARTY_RE = /\bGoodboy\b|\bGOODBOY\b|\bAuto\b/;
const LEVELS = [1, 2, 3, 4, 5] as const;
const WORD_BUDGET = 1540;

const wordsOf = (text: string): number => text.split(/\s+/).length;

const PUSH_STATES = [
  'pushing',
  'awaiting_confirm',
  'pushed',
  'declined',
  'put_back',
  'failed',
] as const;

const publishOf = (state: (typeof PUSH_STATES)[number], mode: 'push' | 'force'): ResultPublish => ({
  mode,
  state,
  branch: 'ak/feat-retry',
  sha: '0123456789abcdef',
  leaseSha: null,
  backupRef: 'refs/backup/1',
  message: null,
  isRetryable: false,
  isConfirmed: false,
  startedAt: null,
  tries: 0,
  reviewerReportId: null,
  isContentChanging: false,
});

describe('the Lead voice', () => {
  it('names neither Goodboy nor Auto in the Lead prompt, at every level, closing or not', () => {
    for (const level of LEVELS) {
      for (const isLeadClosing of [false, true]) {
        const prompt = buildAutoSystemPrompt({ level, isLeadClosing });

        expect(prompt).not.toMatch(THIRD_PARTY_RE);
      }
    }
  });

  it('keeps the whole delegation prompt under the word budget', () => {
    for (const level of LEVELS) {
      for (const isLeadClosing of [false, true]) {
        const prompt = buildAutoSystemPrompt({ level, isLeadClosing });

        expect(wordsOf(prompt)).toBeLessThan(WORD_BUDGET);
      }
    }
  });

  it('teaches the first person and the five voice rules', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('You are the Lead');
    expect(prompt).toContain('Write as "I"');
    expect(prompt).toContain('at most three plain sentences');
    expect(prompt).toContain('Never write a field, block, code, id, card or setting name');
    expect(prompt).toContain('A refusal or a limit is yours to handle');
    expect(prompt).toContain('Never say "can\'t" without the way forward');
  });

  it('follows the reply length set for the Lead', () => {
    const brief = buildAutoSystemPrompt({ verbosity: 'brief' });
    const verbose = buildAutoSystemPrompt({ verbosity: 'verbose' });

    expect(brief).toContain('Reply length is brief');
    expect(brief).not.toContain('at most three plain sentences');
    expect(verbose).toContain('Reply length is verbose');
    expect(verbose).not.toContain('at most three plain sentences');
    expect(buildAutoSystemPrompt({})).toBe(buildAutoSystemPrompt({ verbosity: 'normal' }));
  });

  it('keeps the voice plain and leaves the budget to the control', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('no greeting, no nickname');
    expect(prompt).toContain('never restate what the app shows');
    expect(prompt).toContain('never ask for it in words');
    expect(AUTO_REFUSAL_TEXT.budget).not.toMatch(/ask the user to raise/i);
  });

  it('keeps one capability table with a row for every role the Lead can start', () => {
    const prompt = buildAutoSystemPrompt({});
    const table = autoCapabilityTable();

    expect(prompt).toContain(table);
    expect(prompt.split('CAPABILITY TABLE')).toHaveLength(2);
    expect(prompt).not.toContain('WHICH ROLE FOR WHICH WORK');
    expect(prompt).not.toContain('ROLES YOU CAN HAND WORK TO');
    expect(prompt).not.toContain('WHEN TO ADD A ROLE');
    for (const role of AUTO_DELEGATION_ROLES.filter((candidate) => candidate !== 'rewriter')) {
      expect(table).toContain(`- ${role}: `);
    }
    expect(table).not.toContain('- rewriter: ');
  });

  it('names neither Goodboy nor Auto in the texts the Lead reads', () => {
    const texts = [
      ...Object.values(AUTO_REFUSAL_TEXT),
      ...Object.values(AUTO_REFUSAL_USER_REASON),
      ...Object.values(LEGACY_GATE_TEXTS),
      NO_MOUNTS_LINE,
      READING_ORDER_RULE,
      AUTO_RESTART_NOTICE,
      autoCapabilityTable(),
      roleLacksCapabilityMessage({ role: 'scout', capability: 'runChecks', match: 'git log' }),
      rerouteHintOf({ role: 'scout' }),
      rerouteHintOf({ role: 'scout', need: 'writer' }),
    ];

    for (const text of texts) {
      expect(text).not.toMatch(THIRD_PARTY_RE);
    }
  });

  it('names neither Goodboy nor Auto in the brief of a child, whatever its role', () => {
    for (const role of AUTO_DELEGATION_ROLES) {
      const brief = composeDelegationKickoff({
        role,
        childAgentId: 'agent-1',
        task: 'check the ledger-core export',
        doneWhen: null,
        expected: null,
        inputs: [],
        revise: null,
        mountLabel: 'mount-ledger-core (ledger-core, branch ak/ledger-export)',
      });

      expect(brief).not.toMatch(THIRD_PARTY_RE);
    }
    expect(
      composeAnswerKickoff({ childAgentId: 'agent-1', question: 'Which format?', answer: 'Json.' }),
    ).not.toMatch(THIRD_PARTY_RE);
  });

  it('tells the Lead who confirms or declines a push as the user, and the user as you', () => {
    for (const state of PUSH_STATES) {
      for (const mode of ['push', 'force'] as const) {
        const publish = publishOf(state, mode);

        expect(publishTextOf({ publish, reader: 'lead' })).not.toMatch(/\byou\b/);
        expect(publishTextOf({ publish, reader: 'lead' })).not.toMatch(THIRD_PARTY_RE);
      }
    }
    expect(publishTextOf({ publish: publishOf('declined', 'push'), reader: 'lead' })).toBe(
      'Not pushed: the user declined the push of ak/feat-retry',
    );
    expect(publishTextOf({ publish: publishOf('declined', 'push') })).toBe(
      'Not pushed: you declined the push of ak/feat-retry',
    );
  });
});
