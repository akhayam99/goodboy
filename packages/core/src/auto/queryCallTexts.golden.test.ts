import { describe, expect, it } from 'vitest';
import { browserActLineOf } from './browserActLineOf';
import { childAskVerdictOf } from './childAskVerdictOf';
import { composeCloseNudgeKickoff } from './closeNudge';
import { jobBriefOf, jobExpectedOf } from './jobBrief';
import { AUTO_JOBS } from './jobs';
import { composeDelegationKickoff } from './kickoff';
import { roleToolFlagsOf } from './roleToolFlags';

const MOUNT_ROOT = '/repos/ledger-core';

const ONE_JOB_PER_KIND_OF_RULES = ['scout', 'reviewer', 'planner', 'implementer', 'git'] as const;

describe('texts that name the call on a Mac and on Linux', () => {
  it.each(AUTO_JOBS)('keeps every character of the brief of %s', async (job) => {
    const text = [
      jobBriefOf({ job, area: 'ledger-core', isWindows: false }),
      jobExpectedOf({ role: job, isWindows: false }),
    ];

    await expect(`${text.join('\n\n')}\n`).toMatchFileSnapshot(
      `./__snapshots__/query-call/brief-${job}.txt`,
    );
  });

  it.each(ONE_JOB_PER_KIND_OF_RULES)('keeps every permission rule of %s', async (job) => {
    const { allowed, denied } = roleToolFlagsOf({
      role: job,
      mountRoots: [MOUNT_ROOT],
      isWindows: false,
    });
    const text = ['allowed', ...allowed, '', 'denied', ...denied];

    await expect(`${text.join('\n')}\n`).toMatchFileSnapshot(
      `./__snapshots__/query-call/rules-${job}.txt`,
    );
  });

  it('keeps every character of a kickoff, a reminder and the lines of the browser', async () => {
    const kickoff = composeDelegationKickoff({
      role: 'scribe',
      childAgentId: 'agent-1',
      task: 'Answer the open review threads of notify-relay.',
      doneWhen: null,
      expected: null,
      inputs: [],
      revise: null,
      mountLabel: 'notify-relay',
      isWindows: false,
    });
    const verdict = childAskVerdictOf({
      job: 'scribe',
      toolName: 'Bash',
      input: { command: 'gh api graphql -f query=x' },
      mountRoots: [MOUNT_ROOT],
      isWindows: false,
    });
    const text = [
      kickoff,
      composeCloseNudgeKickoff({ role: 'scribe', childAgentId: 'agent-1', isWindows: false }),
      browserActLineOf({ tabId: 'tab-1', site: 'https://acme.test', isWindows: false }),
      JSON.stringify(verdict),
    ];

    await expect(`${text.join('\n\n---\n\n')}\n`).toMatchFileSnapshot(
      './__snapshots__/query-call/kickoff.txt',
    );
  });
});
