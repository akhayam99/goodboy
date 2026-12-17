import { describe, expect, it } from 'vitest';
import { parseChildClosing } from './closing';
import { buildDelegationResult, renderDelegationResult, type BuildResultParams } from './result';
import { rolesWithCapabilityOf } from './roleCapabilities';
import {
  autoNeedRefusalOf,
  commandNeedsOf,
  isMissingShellText,
  commandDeniedHintOf,
  rerouteHintOf,
  roleLacksCapabilityMessage,
} from './roleTools';
import { AUTO_CLOSED_ROLES, AUTO_DELEGATION_ROLES } from './roles';

const firstPhraseOf = ({ text }: { readonly text: string }): string | null =>
  commandNeedsOf({ text })[0]?.phrase ?? null;

describe('commandNeedsOf', () => {
  it.each([
    'Run git log on the branch and git ls-remote on origin to compare them.',
    'Check what ls-remote returns for ledger-core.',
    'Execute the test script for notify-relay.',
    'Run pnpm test in the mount.',
    'Check each commit in `a1b2c3d4e..HEAD`: does its subject match its diff?',
    'Compare origin/main...HEAD and list the commits that revert each other.',
    'List the files of each commit on ak/feat-retry in ledger-core.',
    'Report the Co-Authored-By trailer of every commit.',
    'Say whether the remote branch of notify-relay still exists.',
    'Check that the remote branch exists before the rewrite.',
  ])('flags a task that runs commands: %s', (text) => {
    expect(commandNeedsOf({ text })).not.toEqual([]);
  });

  it.each([
    'Find where the retry limit is set in payments-api.',
    'Explain why the checkout total is wrong.',
    'Review the HTTP trailers handling in ledger-core.',
    'Compare the versions 1.2.0...1.4.0 of the changelog of notify-relay.',
    'Wait... then read the file; deadbeef is not a commit here.',
    '',
  ])('leaves a task that only reads: %s', (text) => {
    expect(commandNeedsOf({ text })).toEqual([]);
  });
});

describe('commandNeedsOf on branch and history work', () => {
  it.each([
    ['Retarget the pull request to main.', 'retargetPullRequest'],
    ['Change the base of the PR to release/1.2.', 'retargetPullRequest'],
    ['Move the PR base to main and delete the old branch.', 'retargetPullRequest'],
    ['Run gh pr edit 12 --base main.', 'retargetPullRequest'],
    ['Close the pull request with gh pr close, keep the branch.', 'closePullRequest'],
    ['Close the superseded PR.', 'closePullRequest'],
    ['Delete the remote branch ak/feat-retry.', 'deleteRemoteBranch'],
    ['Delete the old branch after the retarget.', 'deleteRemoteBranch'],
    ['Run git push origin --delete ak/feat-retry.', 'deleteRemoteBranch'],
    ['Run git push origin :ak/feat-retry.', 'deleteRemoteBranch'],
    ['Run gh api -X DELETE repos/acme/ledger-core/git/refs/heads/old.', 'deleteRemoteBranch'],
    ['Rebase the branch onto main.', 'commit'],
    ['Run git rebase main.', 'commit'],
    ['Squash the 4 fixup commits.', 'commit'],
    ['Group the commits by feature.', 'commit'],
    ['Reword the last commit.', 'commit'],
    ['Force push the branch when done.', 'pushBranch'],
  ] as const)('maps %s to %s', (text, capability) => {
    expect(commandNeedsOf({ text })[0]?.capability).toBe(capability);
  });

  it('keeps a plain push on pushBranch and a plain pull request edit on writeToHost', () => {
    expect(commandNeedsOf({ text: 'Run git push origin ak/feat-retry.' })[0]?.capability).toBe(
      'pushBranch',
    );
    expect(commandNeedsOf({ text: 'Run gh pr edit 12 --title New.' })[0]?.capability).toBe(
      'writeToHost',
    );
  });

  it.each([
    'Never force push this branch.',
    'Do not retarget the pull request.',
    'Explain the base class of the Acme parser.',
    'Do not squash the commits.',
  ])('ignores %s', (text) => {
    expect(commandNeedsOf({ text })).toEqual([]);
  });

  it('refuses the work for every role but the git agent, naming the git agent', () => {
    for (const text of [
      'Retarget the pull request to main.',
      'Delete the remote branch ak/feat-retry.',
      'Run gh pr edit 12 --base main.',
      'Run git push origin --delete ak/feat-retry.',
    ]) {
      for (const role of AUTO_DELEGATION_ROLES) {
        const refusal = autoNeedRefusalOf({ role, texts: [text] });
        if (role === 'git') {
          expect(refusal, text).toBeNull();
          continue;
        }
        expect(refusal, `${role}: ${text}`).toContain('git');
      }
    }
  });

  it('refuses history work for a role that cannot commit', () => {
    for (const role of ['scout', 'reviewer', 'scribe'] as const) {
      expect(autoNeedRefusalOf({ role, texts: ['Rebase the branch onto main.'] })).toContain('git');
    }
    expect(autoNeedRefusalOf({ role: 'git', texts: ['Rebase the branch onto main.'] })).toBeNull();
  });

  it('sends a pull request close to the git agent with its marker, never the scribe', () => {
    const task = 'Close the pull request with gh pr close, keep the branch.';
    expect(autoNeedRefusalOf({ role: 'git', texts: [task] })).toBeNull();
    for (const role of ['scribe', 'implementer'] as const) {
      const refusal = autoNeedRefusalOf({ role, texts: [task] });
      expect(refusal).toContain('git');
      expect(refusal).toContain('<<pr-close>>');
      expect(refusal).not.toContain('scribe writes');
    }
  });

  it('still refuses git for a pull request comment and points at the scribe', () => {
    const refusal = autoNeedRefusalOf({
      role: 'git',
      texts: ['Comment on the pull request with gh pr comment 12.'],
    });
    expect(refusal).toContain('scribe');
    expect(refusal).toContain('writeToHost');
  });

  it('names the marked action and not a shell command in the hint', () => {
    expect(
      roleLacksCapabilityMessage({ role: 'implementer', capability: 'retargetPullRequest' }),
    ).toContain('marked action');
    expect(
      roleLacksCapabilityMessage({ role: 'implementer', capability: 'deleteRemoteBranch' }),
    ).toContain('the user allows');
  });
});

describe('a command named inside a prohibition', () => {
  it.each([
    'Read the plan files. No yarn install (no node_modules in this folder).',
    'Never run git push from here.',
    'Do not commit anything and do not run git commit.',
    "Don't run pnpm test, only read the files.",
    'Work without running npm install.',
    'No yarn install, git push or pnpm test.',
    'Leggi i file. Senza eseguire yarn install.',
    'Non lanciare git push.',
    'Do not run the tests.',
  ])('is not a command to run: %s', (text) => {
    expect(commandNeedsOf({ text })).toEqual([]);
  });

  it.each([
    ['Run pnpm test in the mount.', 'Run pnpm test'],
    ['No yarn install. Run pnpm test.', 'Run pnpm test'],
    ['Do not run git log, run pnpm test.', 'pnpm test'],
    ['No yarn install, run git status.', 'git status'],
    ['Never push by hand but then git push the branch.', 'git push'],
    ['No node_modules here.\nThen run cargo build.', 'run cargo build'],
  ])('still counts the command that is asked for: %s', (text, match) => {
    expect(commandNeedsOf({ text })).not.toEqual([]);
    expect(firstPhraseOf({ text })).toBe(match);
  });

  it('names the first command that is asked for', () => {
    expect(firstPhraseOf({ text: 'No yarn install. Check git log and pnpm test.' })).toBe(
      'git log',
    );
  });
});

describe('commands written in other ways', () => {
  it.each([
    'Use git -C ledger-core log to list the commits.',
    'Compare with pnpm --dir apps/desktop exec what the package holds.',
    'Check with npx prettier that the files of notify-relay are formatted.',
    'Call vitest run on the retry file of payments-api.',
    'Use tsc --noEmit on ledger-core and list the errors.',
    'Verify the tests pass after reading the change.',
    'Confirm that the typecheck is green on notify-relay.',
    'Make sure the build still succeeds before you answer.',
    'Run the suite of ledger-core.',
    'Run make test in the mount.',
    'Execute `make all` in ledger-core.',
    'Run make all in notify-relay.',
  ])('counts as a command: %s', (text) => {
    expect(commandNeedsOf({ text })).not.toEqual([]);
  });

  it.each([
    'Make sure the plan covers the export.',
    'Plan how to make the retry limit configurable.',
    'Plan how to make all retries configurable.',
    'Find where vitest is configured in payments-api.',
    'Explain how the build passes the version to the app.',
    'Check how the build passes the version to the app.',
    'Report whether the tests cover the retry limit.',
    'Do not verify that the tests pass.',
  ])('leaves a reading task: %s', (text) => {
    expect(commandNeedsOf({ text })).toEqual([]);
  });
});

describe('what a command needs', () => {
  it.each([
    ['Run git log on the branch.', 'readCommands'],
    ['Use git -C ledger-core diff to compare.', 'readCommands'],
    ['Check what ls-remote returns for notify-relay.', 'readCommands'],
    ['Check each commit in `a1b2c3d4e..HEAD`.', 'readCommands'],
    ['Look at gh pr view 421 and gh pr diff 421.', 'readCommands'],
    ['Run pnpm test in the mount.', 'runChecks'],
    ['Verify the tests pass after reading the change.', 'runChecks'],
    ['Then git commit the change.', 'commit'],
    ['Then git push the branch.', 'pushBranch'],
    ['Post it with gh pr comment 421.', 'writeToHost'],
    ['Fix the text with gh pr edit 421.', 'writeToHost'],
    ['Resolve the thread with gh api graphql.', 'writeToHost'],
    ['Finish with gh pr merge 421.', 'merge'],
    ['Run gh api repos/x/y/issues/1/comments -f body=hi.', 'writeToHost'],
    ['Run gh api repos/x/y/pulls/1 --input patch.json.', 'writeToHost'],
    ['Run gh api repos/x/y/pulls/1 --method GET.', 'readCommands'],
    ['Run gh api repos/x/y/contents/a.txt.', 'readCommands'],
    ['Run git fetch origin main first.', 'readCommands'],
    ['Run git rev-parse HEAD.', 'readCommands'],
    ['Read it with gh pr checks 421.', 'readCommands'],
    ['List them with gh issue list.', 'readCommands'],
    ['Then git add the files.', 'commit'],
  ])('reads %s as %s', (text, capability) => {
    expect(commandNeedsOf({ text })[0]?.capability).toBe(capability);
  });

  it('bounds the class of a command to the command, not the prose after it', () => {
    expect(
      commandNeedsOf({
        text: 'Run gh api repos/x/y/pulls/1. Then explain the field and the method used.',
      }).map((need) => need.capability),
    ).toEqual(['readCommands']);
  });

  it('lists every command of a brief in order', () => {
    expect(
      commandNeedsOf({ text: 'Read git diff, then run pnpm test.' }).map((need) => need.capability),
    ).toEqual(['readCommands', 'runChecks']);
  });
});

describe('autoNeedRefusalOf', () => {
  it('lets a reviewer fetch the branch, because a fetch is a read', () => {
    expect(
      autoNeedRefusalOf({ role: 'reviewer', texts: ['Run git fetch origin, then read git diff.'] }),
    ).toBeNull();
  });

  it('lets an implementer read a pull request with gh and name one, because that is not writing', () => {
    for (const text of [
      'Read the pull request with gh pr view 421.',
      'Check gh pr checks 421 and gh pr diff 421.',
      'Implement what the PR #421 asks for, using gh pr as the source.',
      'Read gh pr status first.',
    ]) {
      expect(autoNeedRefusalOf({ role: 'implementer', texts: [text] })).toBeNull();
    }
  });

  it('still names a write to the host an implementer cannot do', () => {
    for (const text of ['Post gh pr comment 421.', 'Run gh pr review 421.', 'Run gh pr create.']) {
      expect(autoNeedRefusalOf({ role: 'implementer', texts: [text] })).toContain('writeToHost');
    }
  });

  it('lets a role with the capability take the command', () => {
    expect(autoNeedRefusalOf({ role: 'tester', texts: ['Run pnpm test.'] })).toBeNull();
    expect(autoNeedRefusalOf({ role: 'reviewer', texts: ['Read git diff.'] })).toBeNull();
    expect(autoNeedRefusalOf({ role: 'scribe', texts: ['Post gh pr comment 421.'] })).toBeNull();
  });

  it('lets a role take a task that only reads', () => {
    expect(
      autoNeedRefusalOf({ role: 'planner', texts: ['Find the retry limit.', '', 'A report.'] }),
    ).toBeNull();
  });

  it('refuses a brief that asks for what the row does not grant, naming the roles that can', () => {
    const refusal = autoNeedRefusalOf({
      role: 'reviewer',
      texts: ['Review the retry change.', 'Verify the tests pass.', 'The output of git log.'],
    });
    expect(refusal).toContain('reviewer cannot run tests');
    expect(refusal).toContain(rolesWithCapabilityOf({ capability: 'runChecks' }).join(', '));
    expect(refusal).toContain('The task matched: `Verify the tests pass`');
  });

  it('refuses the later command when the first one is allowed', () => {
    expect(
      autoNeedRefusalOf({ role: 'scout', texts: ['Read git diff, then git commit it.'] }),
    ).toContain('scout cannot stage and commit');
  });

  it('refuses a scribe that is asked to commit or run checks, and an implementer that is asked to comment', () => {
    expect(autoNeedRefusalOf({ role: 'scribe', texts: ['Run pnpm test first.'] })).toContain(
      'a role that can (runChecks)',
    );
    expect(
      autoNeedRefusalOf({ role: 'implementer', texts: ['Post gh pr comment 421.'] }),
    ).toContain('a role that can (writeToHost): scribe');
  });

  it('refuses a reading role asked to edit or commit before it starts, and offers to rebrief it', () => {
    const planner = autoNeedRefusalOf({
      role: 'planner',
      texts: ['Plan the two stacked pull requests, then edit the files to split them.'],
    });
    expect(planner).toContain('planner cannot edit files');
    expect(planner).toContain('a role that can (editFiles): implementer');
    expect(planner).toContain('brief it to read and say what to change');
    expect(
      autoNeedRefusalOf({ role: 'investigator', texts: ['Find the cause. Commit the fix.'] }),
    ).toContain('investigator cannot');
    expect(
      autoNeedRefusalOf({ role: 'planner', texts: ['Plan which files to edit and the change.'] }),
    ).toBeNull();
    expect(
      autoNeedRefusalOf({ role: 'planner', texts: ['Plan the split. Never edit the files.'] }),
    ).toBeNull();
    expect(
      autoNeedRefusalOf({ role: 'implementer', texts: ['Edit the files and commit the change.'] }),
    ).toBeNull();
  });

  it('refuses a merge for every role and points at the scribe flag', () => {
    for (const role of AUTO_DELEGATION_ROLES) {
      expect(autoNeedRefusalOf({ role, texts: ['Finish with gh pr merge 421.'] })).toContain(
        '"merge":true',
      );
    }
  });
});

describe('isMissingShellText', () => {
  it('reads the words a child uses when it has no shell', () => {
    expect(
      isMissingShellText({
        text: 'Check incomplete: no shell tool in this session, so neither git command ran.',
      }),
    ).toBe(true);
    expect(isMissingShellText({ text: 'I do not have a shell here.' })).toBe(true);
    expect(isMissingShellText({ text: 'The mount is missing, so I stopped.' })).toBe(false);
  });
});

describe('roleLacksCapabilityMessage', () => {
  it('names the roles that have the capability', () => {
    const message = roleLacksCapabilityMessage({ role: 'investigator', capability: 'runChecks' });
    expect(message).toContain('investigator cannot run tests');
    expect(message).toContain('implementer');
    expect(message).not.toContain('scout,');
  });

  it('never lists a role Auto cannot start', () => {
    for (const closed of AUTO_CLOSED_ROLES) {
      expect(roleLacksCapabilityMessage({ role: 'planner', capability: 'commit' })).not.toContain(
        closed,
      );
      expect(rerouteHintOf({ role: 'scout' })).not.toContain(closed);
      expect(rerouteHintOf({ role: 'scout', need: 'writer' })).not.toContain(closed);
    }
  });

  it('offers the scribe for a write to the host and for nothing that runs code', () => {
    expect(roleLacksCapabilityMessage({ role: 'scout', capability: 'writeToHost' })).toContain(
      'scribe',
    );
    expect(roleLacksCapabilityMessage({ role: 'scout', capability: 'runChecks' })).not.toContain(
      'scribe',
    );
    expect(rerouteHintOf({ role: 'scout' })).toMatch(/run commands \([^)]*\)/);
    expect(/run commands \(([^)]*)\)/.exec(rerouteHintOf({ role: 'scout' }))?.[1]).not.toContain(
      'scribe',
    );
    expect(rerouteHintOf({ role: 'scout', need: 'writer' })).not.toContain('scribe');
  });

  it('sends review thread work to the scribe and never sends the user to settings', () => {
    expect(rerouteHintOf({ role: 'scout' })).toContain(
      'Review thread ids, replies and resolves go to a scribe',
    );
    const denied = commandDeniedHintOf();
    expect(denied).toContain('a thread reply or a resolve through a scribe');
    expect(denied).toContain("reads the review threads with the app's query tool");
    expect(denied).toContain('Never ask the user to change a permission or a setting');
    expect(roleLacksCapabilityMessage({ role: 'scout', capability: 'writeToHost' })).toContain(
      'the scribe reads the thread ids itself',
    );
  });

  it('is unchanged when no phrase matched', () => {
    expect(roleLacksCapabilityMessage({ role: 'planner', capability: 'commit' })).toBe(
      roleLacksCapabilityMessage({ role: 'planner', capability: 'commit', match: null }),
    );
    expect(roleLacksCapabilityMessage({ role: 'planner', capability: 'commit' })).not.toContain(
      'matched',
    );
  });

  it('quotes the exact phrase that matched so the brief can be fixed in one try', () => {
    const text = 'Plan the export. Run pnpm test before you write it.';
    const message = roleLacksCapabilityMessage({
      role: 'planner',
      capability: 'runChecks',
      match: firstPhraseOf({ text }),
    });
    expect(message).toContain('The task matched: `Run pnpm test`.');
    expect(message).toContain('Reword or drop that phrase');
  });
});

const ID = 'agent-investigator-1';

const blockedBy = (summary: string): BuildResultParams => ({
  delegationId: 'delegation-1',
  attemptId: 'attempt-1',
  treeId: 'tree-1',
  generation: 1,
  childAgentId: ID,
  role: 'investigator',
  routing: { provider: 'anthropic', model: 'sonnet', effort: 'high', reason: 'a diagnosis' },
  exit: 'ok',
  isTimedOut: false,
  turns: 1,
  durationMs: 9_000,
  closing: parseChildClosing({
    text: `${summary}\n<<step-done id="${ID}" status="blocked">>`,
    childAgentId: ID,
  }),
  summary: null,
  summarySource: 'child',
  changedFiles: [],
  checks: [],
  artifacts: [],
  artifactPersistence: 'not_applicable',
  isArtifactExpected: false,
  openQuestions: [],
  costUsd: 0.1,
});

describe('a child blocked for a missing shell', () => {
  it('reads an old block that says it had no shell as no_shell and tells Auto to reroute once', () => {
    const result = buildDelegationResult(
      blockedBy('Check incomplete: no shell tool in this session, so neither git command ran.'),
    );
    expect(result.outcome).toBe('blocked');
    expect(result.reason).toBe('no_shell');
    const text = renderDelegationResult({ result });
    expect(text).toContain('hand the same task once to a role that can run commands');
    expect(text).not.toContain('investigator)');
  });

  it('reads any other old block as needs_user with no hint', () => {
    const result = buildDelegationResult(blockedBy('The mount holds no ledger-core checkout.'));
    expect(result.reason).toBe('needs_user');
    expect(renderDelegationResult({ result })).not.toContain('hand the same task once');
  });

  it('still reroutes a stored result from before the needs attribute', () => {
    const result = {
      ...buildDelegationResult(blockedBy('The mount holds no ledger-core checkout.')),
      reason: 'missing_tool',
    };
    expect(renderDelegationResult({ result })).toContain('a role that can run commands');
  });
});
