import { describe, expect, it } from 'vitest';
import { bashGrantMatches } from '../auto/bashGrantMatches';
import { browserActLineOf } from '../auto/browserActLineOf';
import { childAskVerdictOf } from '../auto/childAskVerdictOf';
import { composeCloseNudgeKickoff } from '../auto/closeNudge';
import { jobBriefOf, jobExpectedOf } from '../auto/jobBrief';
import { AUTO_JOBS } from '../auto/jobs';
import { roleToolFlagsOf } from '../auto/roleToolFlags';
import { queryCallOf } from './queryCallOf';

type RunParams = {
  readonly command: string;
};

const SCOUT = roleToolFlagsOf({ role: 'scout', isWindows: true });

const isRunBySscout = ({ command }: RunParams): boolean =>
  SCOUT.allowed.some((grant) => bashGrantMatches({ grant, command })) &&
  !SCOUT.denied.some((grant) => bashGrantMatches({ grant, command }));

describe('the call on Windows', () => {
  it('is one plain word that every shell runs', () => {
    expect(queryCallOf({ isWindows: true })).toBe('goodboy query');
  });

  it('is the one every text of the core names', () => {
    const texts = [
      ...AUTO_JOBS.flatMap((job) => [
        jobBriefOf({ job, area: 'ledger-core', isWindows: true }),
        jobExpectedOf({ role: job, isWindows: true }),
      ]),
      composeCloseNudgeKickoff({ role: 'scribe', childAgentId: 'agent-1', isWindows: true }),
      browserActLineOf({ tabId: 'tab-1', site: 'https://acme.test', isWindows: true }),
      JSON.stringify(
        childAskVerdictOf({
          job: 'scribe',
          toolName: 'Bash',
          input: { command: 'gh api graphql -f query=x' },
          mountRoots: [],
          isWindows: true,
        }),
      ),
    ].join('\n');

    expect(texts).toContain('`goodboy query` reads');
    expect(texts).toContain('`goodboy query github pr-comments`');
    expect(texts).toContain('`goodboy query browser controls --tab tab-1`');
    expect(texts).toContain('`goodboy query github pr`');
    expect(texts).not.toContain('GOODBOY_BIN');
  });

  it('is allowed to a reading job as the agent types it, and nothing wider', () => {
    expect(isRunBySscout({ command: 'goodboy query github pr-comments --number 4' })).toBe(true);
    expect(isRunBySscout({ command: 'goodboy query linear --help' })).toBe(true);

    for (const command of [
      'goodboy',
      'goodboy query',
      'goodboy once-allows',
      'goodboy query github pr-merge --number 4',
      'goodboy query linear comment-create --id ENG-1 --body-file note.md',
      'goodboy query mount fork --mount mount-1',
      'goodboy-desktop query github pr',
      '"$GOODBOY_BIN" query github pr',
    ]) {
      expect(isRunBySscout({ command }), command).toBe(false);
    }
  });

  it('has one rule for each command, with no second spelling', () => {
    const rules = [...SCOUT.allowed, ...SCOUT.denied].filter((rule) => rule.includes(' query '));

    expect(rules.length).toBeGreaterThan(0);
    expect(rules.every((rule) => rule.startsWith('Bash(goodboy query '))).toBe(true);
    expect(new Set(rules).size).toBe(rules.length);
  });
});
