import { describe, expect, it } from 'vitest';
import { extractStepDone } from '../context/marker-parsing';
import { AUTO_DELEGATION_ROLES, autoJobOf, isAutoWriterRole } from './roles';
import { AUTO_DEPENDENCIES_RULE, jobBriefOf, jobDoneWhenOf } from './jobBrief';
import { JOBS } from './jobs';
import {
  AUTO_KICKOFF_HEADER,
  composeAnswerKickoff,
  composeDelegationKickoff,
  kickoffGuidanceOf,
  type DelegationKickoffParams,
} from './kickoff';

const base = (overrides: Partial<DelegationKickoffParams> = {}): DelegationKickoffParams => ({
  role: 'implementer',
  childAgentId: 'agent-implementer-1',
  task: 'add the ledger export to ledger-core',
  doneWhen: null,
  expected: null,
  inputs: [],
  revise: null,
  mountLabel: 'mount-ledger-core (ledger-core, branch ak/ledger-export)',
  isWindows: false,
  ...overrides,
});

describe('the kickoff of an answered question', () => {
  const answered = {
    childAgentId: 'agent-implementer-1',
    question: 'Which format?',
    answer: 'Json.',
  };

  it('holds only the question and the answer when the session is kept', () => {
    const text = composeAnswerKickoff(answered);
    expect(text).toContain('**Your question** Which format?');
    expect(text).toContain('**Answer** Json.');
    expect(text).not.toContain('Your session was not kept');
  });

  it('puts the first brief and where the child stopped before the question when it is not kept', () => {
    const text = composeAnswerKickoff({
      ...answered,
      memory: { brief: '**Task** add the export', tail: 'Wrote the header.' },
    });
    expect(text.indexOf('**Task** add the export')).toBeLessThan(text.indexOf('**Your question**'));
    expect(text).toContain('**Where you stopped** Wrote the header.');
  });

  it('leaves out where the child stopped when nothing was kept', () => {
    const text = composeAnswerKickoff({ ...answered, memory: { brief: '**Task** x', tail: null } });
    expect(text).not.toContain('**Where you stopped**');
  });
});

describe('the brief of a scribe on review threads', () => {
  it('reads the threads with the query tool, never stops on a partial list and batches past the cap', () => {
    const kickoff = composeDelegationKickoff(
      base({ role: 'scribe', childAgentId: 'agent-scribe-1', task: 'answer the review threads' }),
    );
    expect(kickoff).toContain('`"$GOODBOY_BIN" query github pr-comments`: it reads every page');
    expect(kickoff).toContain('Never stop on a list that looks partial');
    expect(kickoff).toContain('At most 20 marked actions run in one turn');
  });
});

describe('the kickoff of a delegated child', () => {
  it('tells the child to follow a settling decision instead of asking', () => {
    const text = composeDelegationKickoff(base());
    expect(text).toContain('follow it and do not ask');
    expect(text).toContain('even when it says assumed or proposed');
  });

  it('asks a writer to report the attachments it acted on, and nobody else', () => {
    const writer = composeDelegationKickoff(base({ role: 'implementer' }));
    const reader = composeDelegationKickoff(base({ role: 'scout' }));

    expect(writer).toContain('addressed=');
    expect(writer).toContain('not_relevant=');
    expect(reader).not.toContain('addressed=');
  });

  it('starts with the header that says who started the child and where a question goes', () => {
    const text = composeDelegationKickoff(base());
    expect(text.startsWith(AUTO_KICKOFF_HEADER)).toBe(true);
    expect(AUTO_KICKOFF_HEADER).toContain('A question you ask goes to the Lead first.');
  });

  it('puts the decisions of the brief before the task and writes nothing without them', () => {
    const decisions = '**Decisions** Written in full.\n- D27 Round once per batch.';
    const text = composeDelegationKickoff(base({ decisions }));
    expect(text.indexOf(decisions)).toBeGreaterThan(0);
    expect(text.indexOf(decisions)).toBeLessThan(text.indexOf('**Task**'));
    expect(composeDelegationKickoff(base())).not.toContain('**Decisions**');
  });

  it('lets a writer put a long report in a report artifact and keeps the scout expectation', () => {
    for (const role of ['implementer', 'tester', 'docs', 'ci-fixer'] as const) {
      expect(composeDelegationKickoff(base({ role }))).toContain('<<artifact v=1 kind=report>>');
    }
    expect(composeDelegationKickoff(base({ role: 'scout', mountLabel: null }))).toContain(
      '**Expected output** A report artifact',
    );
  });

  it('forbids a child to split its work or start agents of its own', () => {
    for (const marker of ['<<fan-out>>', '<<scout-split>>', '<<handoff>>']) {
      expect(AUTO_KICKOFF_HEADER).toContain(marker);
    }
    expect(AUTO_KICKOFF_HEADER).toContain('never start other agents yourself');
  });

  it('ends with a closing line the app can read back for that exact agent', () => {
    const text = composeDelegationKickoff(base());
    expect(extractStepDone(text)?.id).toBe('agent-implementer-1');
    expect(text).toContain('<<ctx-question blocking="true">>');
  });

  it('tells a child that cannot finish to return its report and one request, never to block', () => {
    const text = composeDelegationKickoff(base());
    expect(text).toContain(
      '<<step-done id="agent-implementer-1" status="returned" needs="shell">>` and one line after it: what you need.',
    );
    expect(text).toContain('do what you can, write your report');
    for (const needs of ['`shell`', '`writer`', '`role:<role>`', '`decision`', '`user`']) {
      expect(text).toContain(needs);
    }
    expect(text).not.toContain('status="blocked"');
  });

  it('tells a reading role to keep its report in the reply, and no writer', () => {
    for (const role of AUTO_DELEGATION_ROLES) {
      const text = composeDelegationKickoff(base({ role }));
      expect(text.includes('write your report in this reply'), role).toBe(
        !isAutoWriterRole({ role }),
      );
      expect(text.includes('Never write it to a plan file.'), role).toBe(
        !isAutoWriterRole({ role }),
      );
    }
  });

  it('tells a writer which mount it changes and a reader that it never changes a file', () => {
    expect(composeDelegationKickoff(base())).toContain('**Mount** mount-ledger-core');
    const reader = composeDelegationKickoff(base({ role: 'scout', mountLabel: null }));
    expect(reader).toContain('you change no file');
    expect(reader).not.toContain('**Mount**');
  });

  it('tells a writer to stay on its branch and how to ask for another one', () => {
    for (const role of AUTO_DELEGATION_ROLES) {
      const text = composeDelegationKickoff(base({ role }));
      expect(text.includes('commit there, never create or switch one'), role).toBe(
        JOBS[autoJobOf({ role })].set === 'write',
      );
    }
    expect(composeDelegationKickoff(base())).toContain('return with `needs="branch"`');
  });

  it('tells every write job to install missing dependencies in its own mount, and no other', () => {
    for (const role of AUTO_DELEGATION_ROLES) {
      const text = composeDelegationKickoff(base({ role }));
      expect(text.includes(AUTO_DEPENDENCIES_RULE)).toBe(JOBS[autoJobOf({ role })].set === 'write');
    }
    expect(AUTO_DEPENDENCIES_RULE).toContain('Never link or copy node_modules');
    expect(AUTO_DEPENDENCIES_RULE).toContain(
      'even if the task or the guidance says not to install',
    );
    expect(AUTO_DEPENDENCIES_RULE).toContain('never pass --no-verify');
  });

  it('says on a retry that the earlier attempt did not finish, right after the role', () => {
    const text = composeDelegationKickoff(
      base({ retryNote: 'The earlier attempt ended timed_out (deadline_passed).' }),
    );
    expect(text).toContain('**Retry** The earlier attempt ended timed_out (deadline_passed).');
    expect(text.indexOf('**Retry**')).toBeGreaterThan(text.indexOf('Job: implementer'));
    expect(text.indexOf('**Retry**')).toBeLessThan(text.indexOf('**Task**'));
    expect(composeDelegationKickoff(base())).not.toContain('**Retry**');
  });

  it('uses the role default for done-when and keeps a given one', () => {
    for (const role of AUTO_DELEGATION_ROLES) {
      expect(composeDelegationKickoff(base({ role }))).toContain(jobDoneWhenOf({ role }));
    }
    const given = composeDelegationKickoff(base({ doneWhen: 'the build passes' }));
    expect(given).toContain('**Done when** the build passes');
    expect(given).not.toContain(jobDoneWhenOf({ role: 'implementer' }));
  });

  it('tells an implementer that nothing is pushed', () => {
    const text = composeDelegationKickoff(base({ role: 'implementer' }));
    expect(text).toContain('Nothing is pushed.');
    expect(jobDoneWhenOf({ role: 'implementer' }).endsWith('Nothing is pushed.')).toBe(true);
  });

  it('forbids handing work on, fan-out and subagents', () => {
    const text = composeDelegationKickoff(base());
    expect(text).toContain('Do not hand the work to another agent');
    expect(text).toContain('do not start subagents');
  });

  it('passes earlier artifacts in full, with id and version', () => {
    const text = composeDelegationKickoff(
      base({
        inputs: [
          {
            artifactId: 'artifact-plan-1',
            kind: 'plan',
            title: 'Plan for notify-relay',
            revision: 3,
            body: '# Plan\n\n- step one',
          },
        ],
      }),
    );
    expect(text).toContain('**Earlier plan** Plan for notify-relay (artifact-plan-1, version 3)');
    expect(text).toContain('# Plan\n\n- step one');
  });

  it('hands a scout report to the next agent whole, past the brief limit', () => {
    const body = `# Findings\n\n${'The retry limit is read in payments-api. '.repeat(120)}`;
    const text = composeDelegationKickoff(
      base({
        role: 'implementer',
        inputs: [
          {
            artifactId: 'artifact-report-1',
            kind: 'report',
            title: 'Retry limit in payments-api',
            revision: 1,
            body,
          },
        ],
      }),
    );
    expect(text).toContain('**Earlier report** Retry limit in payments-api (artifact-report-1');
    expect(text).toContain(body);
  });

  it('builds a revise request in the order the design fixes', () => {
    const text = composeDelegationKickoff(
      base({
        role: 'planner',
        childAgentId: 'agent-planner-1',
        mountLabel: null,
        revise: {
          artifactId: 'artifact-plan-1',
          kind: 'plan',
          title: 'Plan for notify-relay',
          revision: 2,
          body: '# Plan v2',
          userWords: ['drop the second step', 'keep the rollout'],
          autoReading: 'remove step two only',
          history: [{ revision: 2, author: 'agent', ask: 'add a rollout' }],
        },
      }),
    );
    const order = [
      'Revise the plan Plan for notify-relay, now at version 2, into version 3',
      '**The user wrote (verbatim)**\ndrop the second step\nkeep the rollout',
      "**The Lead's reading** remove step two only",
      '**Rules** Write the full updated plan as one plan block, never a patch',
      '**Earlier changes, newest first**',
      '**Current version 2**\n# Plan v2',
    ].map((part) => text.indexOf(part));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe('the guidance of one run in a child brief', () => {
  const GUIDANCE = 'Keep every change inside payments-api.';

  it('puts a Guidance section right before the task', () => {
    const text = composeDelegationKickoff(base({ guidance: GUIDANCE }));

    expect(text).toContain(`**Guidance**\n${GUIDANCE}\n\n**Task** add the ledger export`);
  });

  it('lets the Task win over a Guidance line that forbids it, and says so in a note', () => {
    const text = composeDelegationKickoff(base({ guidance: GUIDANCE }));
    expect(text).toContain(
      '**Precedence** Where the Guidance forbids what the Task orders, the Task wins',
    );
    expect(text).toContain('one note line saying the brief was overruled');
    expect(text.indexOf('**Precedence**')).toBeGreaterThan(text.indexOf('**Task**'));
    expect(composeDelegationKickoff(base())).not.toContain('**Precedence**');
    expect(kickoffGuidanceOf({ kickoff: text })).toBe(GUIDANCE);
  });

  it('puts the Guidance section before the revise task too', () => {
    const text = composeDelegationKickoff(
      base({
        guidance: GUIDANCE,
        revise: {
          artifactId: 'artifact-plan-1',
          kind: 'plan',
          title: 'Plan for notify-relay',
          revision: 1,
          body: '# Plan v1',
          userWords: [],
          autoReading: null,
          history: [],
        },
      }),
    );

    expect(text.indexOf('**Guidance**')).toBeGreaterThan(-1);
    expect(text.indexOf('**Guidance**')).toBeLessThan(text.indexOf('**Task** Revise the plan'));
  });

  it('reads back the guidance a brief carried, and none from a brief without it', () => {
    const multi = 'Keep every change inside payments-api.\n\nNever touch the ledger.';

    expect(
      kickoffGuidanceOf({ kickoff: composeDelegationKickoff(base({ guidance: GUIDANCE })) }),
    ).toBe(GUIDANCE);
    expect(
      kickoffGuidanceOf({ kickoff: composeDelegationKickoff(base({ guidance: multi })) }),
    ).toBe(multi);
    expect(kickoffGuidanceOf({ kickoff: composeDelegationKickoff(base()) })).toBeNull();
  });

  it('leaves the brief byte for byte the same when the guidance is unset, null or blank', () => {
    const plain = composeDelegationKickoff(base());

    expect(composeDelegationKickoff(base({ guidance: null }))).toBe(plain);
    expect(composeDelegationKickoff(base({ guidance: '   ' }))).toBe(plain);
    expect(plain).not.toContain('**Guidance**');
  });
});

describe('the envelope a child is asked for', () => {
  it('asks for the outcome line, three notes and an honest verdict', () => {
    const text = composeDelegationKickoff({
      role: 'implementer',
      childAgentId: 'agent-1',
      task: 'Raise the retry limit in ledger-core',
      doneWhen: null,
      expected: null,
      inputs: [],
      revise: null,
      mountLabel: null,
      isWindows: false,
    });
    expect(text).toContain('at most 3 short lines');
    expect(text).toContain('verdict="not_ok"');
  });
});

describe('the kickoff of a reviewer with numbered questions', () => {
  const kickoff = composeDelegationKickoff(
    base({
      role: 'reviewer',
      task: 'Review the Harborline branch. 1) Is every change needed? 2) Is there a helper in ledger-core to reuse?',
    }),
  );

  it('asks for one verdict per question with the search or test behind it', () => {
    expect(kickoff).toContain('answer every question in its own line');
    expect(kickoff).toContain('`N. not checked`');
    expect(kickoff).toContain('the search, test or `file:line` behind it');
  });

  it('keeps the questions verbatim in the task', () => {
    expect(kickoff).toContain(
      '1) Is every change needed? 2) Is there a helper in ledger-core to reuse?',
    );
  });
});

describe('the kickoff of a writer that works in a folder', () => {
  const place = 'folder:project-harborline (harborline, in its folder)';
  const kickoff = composeDelegationKickoff(
    base({ role: 'implementer', mountLabel: place, isInFolder: true }),
  );

  it('keeps it in the folder, without git and without a commit', () => {
    expect(kickoff).toContain('You change files only in the folder named below.');
    expect(kickoff).toContain('Create a new app in the folder itself, not in a subfolder');
    expect(kickoff).toContain(
      'Do not commit, switch or reset unless the user asks for it in this session',
    );
  });

  it('never speaks of a branch to commit on', () => {
    expect(kickoff).not.toContain('It is already on its branch');
    expect(kickoff).not.toContain('`git commit`');
    expect(kickoff).not.toContain('to hand a push over');
  });

  it('leaves a reader as it is', () => {
    const reader = base({ role: 'reviewer', mountLabel: place });
    expect(composeDelegationKickoff({ ...reader, isInFolder: true })).toBe(
      composeDelegationKickoff(reader),
    );
  });
});
