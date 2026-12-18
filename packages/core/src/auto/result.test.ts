import { describe, expect, it } from 'vitest';
import { parseChildClosing } from './closing';
import { AUTO_DELIVERY_UNSIGNED_CHARS } from './limits';
import {
  buildDelegationResult,
  renderDelegationResult,
  resolveDelegationOutcome,
  storedResultOf,
  type BuildResultParams,
} from './result';

const ID = 'agent-implementer-1';

const closingOf = (text: string) => parseChildClosing({ text, childAgentId: ID });

const base = (overrides: Partial<BuildResultParams> = {}): BuildResultParams => ({
  delegationId: 'delegation-1',
  attemptId: 'attempt-1',
  treeId: 'tree-1',
  generation: 1,
  childAgentId: ID,
  role: 'implementer',
  routing: {
    provider: 'anthropic',
    model: 'sonnet',
    effort: 'medium',
    reason: 'a standard change',
  },
  exit: 'ok',
  isTimedOut: false,
  turns: 2,
  durationMs: 61_000,
  closing: closingOf(`Done.\n<<step-done id="${ID}">>`),
  summary: null,
  summarySource: 'child',
  changedFiles: [{ path: 'src/ledger.ts', ownership: 'attempt' }],
  checks: [],
  artifacts: [],
  artifactPersistence: 'not_applicable',
  isArtifactExpected: false,
  openQuestions: [],
  costUsd: 0.42,
  ...overrides,
});

describe('the summary a delegation carries', () => {
  it('carries a closing excerpt up to the Runs budget without cutting its last line', () => {
    const text = `${'a'.repeat(6_000)}\nLast line.\n<<step-done id="${ID}">>`;
    const built = buildDelegationResult(base({ closing: closingOf(text) }));
    expect(built.declared.summary.length).toBeLessThanOrEqual(4_000);
    expect(built.declared.summary.endsWith('Last line.')).toBe(true);
  });

  it('reaches the Lead as a short envelope, nothing cut, with the checks whole', () => {
    const text = [
      '<<outcome>>Raised MAX_RETRIES to 5 in ledger-core<</outcome>>',
      '- risk: worst wait grows to 62 s in notify-relay',
      '- pnpm vitest: 14 passed, 0 failed',
      '- typecheck has 2 old errors',
      `${'long report. '.repeat(300)}`,
      `<<step-done id="${ID}">>`,
    ].join('\n');
    const rendered = renderDelegationResult({
      result: buildDelegationResult(
        base({
          closing: closingOf(text),
          checks: [{ name: 'vitest', status: 'pass', source: 'harness' }],
        }),
      ),
    });

    expect(rendered).toContain('  verdict ok: Raised MAX_RETRIES to 5 in ledger-core');
    expect(rendered).toContain('  note: risk: worst wait grows to 62 s in notify-relay');
    expect(rendered).toContain('  note: pnpm vitest: 14 passed, 0 failed');
    expect(rendered).toContain('  check vitest: pass (harness)');
    expect(rendered).not.toContain('long report');
    expect(rendered.length).toBeLessThan(900);
  });

  it('reads not ok, blocked and a stopped agent', () => {
    const notOk = closingOf(
      `<<outcome>>Lint still red<</outcome>>\n<<step-done id="${ID}" verdict="not-ok">>`,
    );
    expect(
      renderDelegationResult({ result: buildDelegationResult(base({ closing: notOk })) }),
    ).toContain('  verdict not ok: Lint still red');
    const blocked = closingOf(
      `<<outcome>>Partial.<</outcome>>\n<<step-done id="${ID}" status="returned" needs="shell">>\n${'Run the build. '.repeat(30)}`,
    );
    const lines = renderDelegationResult({
      result: buildDelegationResult(base({ changedFiles: [], closing: blocked })),
    });
    expect(lines).toContain('  verdict blocked: Partial.');
    expect(
      lines.split('\n').find((line) => line.startsWith('  needs: '))?.length,
    ).toBeLessThanOrEqual(212);
    const stopped = buildDelegationResult(base({ exit: 'cancelled', closing: notOk }));
    expect(stopped.declared.envelope).toBeUndefined();
    expect(renderDelegationResult({ result: stopped })).not.toContain('verdict');
  });

  it('says no verdict and shows 1,200 chars, head plus tail, when the envelope is missing or malformed', () => {
    const built = buildDelegationResult(base({ closing: closingOf('No closing here.') }));
    const bad = {
      ...built,
      declared: { ...built.declared, envelope: { verdict: 'maybe', said: 4 } },
    };
    const result = storedResultOf({
      value: { ...bad, declared: { ...bad.declared, summary: 'x'.repeat(3_000) } },
    });
    if (result === null) {
      throw new Error('a stored result was expected');
    }
    const text = renderDelegationResult({ result });
    expect(text).toContain('  no verdict');
    const said = text.split('\n').find((line) => line.startsWith('  it said: ')) ?? '';
    expect(said.length).toBe('  it said: '.length + AUTO_DELIVERY_UNSIGNED_CHARS);
    expect(said).toContain(' ... ');
  });

  it('reads notes after the outcome line, not the narration before it', () => {
    const closing = closingOf(
      `I will read the policy first.\nNow running the tests.\n<<outcome>>Raised the cap<</outcome>>\n- vitest 14 passed\n- typecheck has 2 old errors\n<<step-done id="${ID}">>`,
    );
    expect(closing.envelope).toEqual({
      verdict: 'ok',
      said: 'Raised the cap',
      needs: '',
      notes: ['vitest 14 passed', 'typecheck has 2 old errors'],
    });
  });

  it('has no envelope without an outcome line, so the Lead reads no verdict and the report', () => {
    const text = `Added the cap in payments-api.\n${'detail. '.repeat(400)}\nLast line: export verified.\n<<step-done id="${ID}">>`;
    const rendered = renderDelegationResult({
      result: buildDelegationResult(base({ closing: closingOf(text) })),
    });
    expect(rendered).toContain('  no verdict');
    expect(rendered).toContain('Added the cap in payments-api.');
    expect(rendered).toContain('Last line: export verified.');
  });

  it('reads the needs line of a not ok child and keeps it out of the notes', () => {
    const closing = closingOf(
      `<<outcome>>The fifth retry test fails<</outcome>>\n- backoff.ts also caps retries\nneeds: backoff.ts is a third file, widen the task\n<<step-done id="${ID}" verdict="not_ok">>`,
    );
    expect(closing.envelope).toMatchObject({
      verdict: 'not_ok',
      needs: 'backoff.ts is a third file, widen the task',
      notes: ['backoff.ts also caps retries'],
    });
    const lines = renderDelegationResult({ result: buildDelegationResult(base({ closing })) });
    expect(lines).toContain('  verdict not ok: The fifth retry test fails');
    expect(lines).toContain('  needs: backoff.ts is a third file, widen the task');
  });

  it('caps the needs line at 200 characters, the dots included', () => {
    const closing = closingOf(
      `<<outcome>>Stuck<</outcome>>\nneeds: ${'a long need '.repeat(40)}\n<<step-done id="${ID}" verdict="not_ok">>`,
    );
    expect(closing.envelope.needs).toHaveLength(200);
    expect(closing.envelope.needs.endsWith('...')).toBe(true);
  });

  it('shows the lines each changed file added and removed to the Lead', () => {
    const rendered = renderDelegationResult({
      result: buildDelegationResult(
        base({
          closing: closingOf(`<<outcome>>Done<</outcome>>\n<<step-done id="${ID}">>`),
          changedFiles: [{ path: 'src/ledger.ts', ownership: 'attempt', added: 25, removed: 1 }],
        }),
      ),
    });
    expect(rendered).toContain('  changed files: src/ledger.ts (attempt, +25 -1)');
  });

  it('keeps the outcome line in the stored summary', () => {
    const closing = closingOf(
      `<<outcome>>Done in Acme<</outcome>>\nBody.\n<<step-done id="${ID}">>`,
    );
    expect(closing.summary.startsWith('<<outcome>>Done in Acme<</outcome>>\nBody.')).toBe(true);
  });
});

describe('the outcome of a delegation', () => {
  it('is completed when the child closed with the closing line and the process exited cleanly', () => {
    expect(buildDelegationResult(base())).toMatchObject({
      outcome: 'completed',
      reason: null,
      declared: { completion: 'done' },
    });
  });

  it('fails a missing closing line unless the harness verified an artifact', () => {
    const missing = base({ closing: closingOf('I am done, trust me.') });
    expect(buildDelegationResult(missing)).toMatchObject({
      outcome: 'failed',
      reason: 'no_closing_envelope',
      declared: { completion: 'none' },
    });
    const withArtifact = base({
      closing: closingOf('here is the report'),
      isArtifactExpected: true,
      artifactPersistence: 'ok',
      artifacts: [
        {
          id: 'artifact-report-1',
          kind: 'report',
          title: 'Callers',
          contentHash: 'abcdef0123456789',
          revision: 1,
          baseRevision: null,
        },
      ],
    });
    expect(buildDelegationResult(withArtifact)).toMatchObject({
      outcome: 'completed',
      declared: { completion: 'none' },
    });
  });

  it('reads a plan delivered with a note on what the role could not do as done, not failed', () => {
    const plan = {
      id: 'artifact-plan-1',
      kind: 'plan',
      title: 'Two stacked pull requests for ledger-core',
      contentHash: 'abcdef0123456789',
      revision: 1,
      baseRevision: null,
    } as const;
    const caveat = (needs: string) =>
      base({
        role: 'planner',
        changedFiles: [],
        isArtifactExpected: true,
        artifactPersistence: 'ok',
        artifacts: [plan],
        closing: closingOf(
          `The plan is written. I could not read the commit list.\n<<step-done id="${ID}" status="returned" needs="${needs}">>`,
        ),
      });
    for (const needs of ['shell', 'writer', 'role:implementer']) {
      const result = buildDelegationResult(caveat(needs));
      expect(result, needs).toMatchObject({ outcome: 'completed', reason: 'delivered_with_note' });
      const rendered = renderDelegationResult({ result });
      expect(rendered).toContain(
        needs === 'shell' ? 'its own claim' : 'the artifact is the result, not a failure',
      );
      expect(rendered).not.toContain('so the work did not run');
    }
    expect(buildDelegationResult(caveat('user'))).toMatchObject({ outcome: 'blocked' });
    expect(
      buildDelegationResult({
        ...caveat('shell'),
        artifacts: [],
        artifactPersistence: 'not_written',
      }),
    ).toMatchObject({ outcome: 'failed' });
  });

  it('forces a failure when an artifact the role owes could not be saved', () => {
    expect(
      buildDelegationResult(base({ isArtifactExpected: true, artifactPersistence: 'failed' })),
    ).toMatchObject({ outcome: 'failed', reason: 'artifact_persistence_failed' });
  });

  it('names a report the role never wrote, apart from one it could not save', () => {
    const scout = { role: 'scout', isArtifactExpected: true } as const;
    expect(
      buildDelegationResult(base({ ...scout, artifactPersistence: 'not_written' })),
    ).toMatchObject({ outcome: 'failed', reason: 'report_missing' });
    expect(
      buildDelegationResult(
        base({
          ...scout,
          artifactPersistence: 'not_written',
          closing: closingOf('superseded, nothing to add.'),
        }),
      ),
    ).toMatchObject({ outcome: 'failed', reason: 'no_closing_envelope' });
    expect(
      renderDelegationResult({
        result: buildDelegationResult(base({ ...scout, artifactPersistence: 'not_written' })),
      }),
    ).toContain('it wrote no report');
  });

  it('fails a return as a lost report when the role owes a report it did not write', () => {
    const returned = base({
      role: 'scout',
      changedFiles: [],
      isArtifactExpected: true,
      closing: closingOf(
        `Cannot read the pull request.\n<<step-done id="${ID}" status="returned" needs="shell">>\nA shell.`,
      ),
    });
    expect(
      buildDelegationResult({ ...returned, artifactPersistence: 'not_written' }),
    ).toMatchObject({ outcome: 'failed', reason: 'report_missing' });
    expect(buildDelegationResult({ ...returned, artifactPersistence: 'failed' })).toMatchObject({
      outcome: 'failed',
      reason: 'artifact_persistence_failed',
    });
    expect(buildDelegationResult({ ...returned, artifactPersistence: 'ok' })).toMatchObject({
      outcome: 'blocked',
      reason: 'needs_shell',
    });
  });

  it('reads the reason of a return from its needs attribute', () => {
    const cases = [
      ['shell', 'needs_shell'],
      ['writer', 'needs_writer'],
      ['role:investigator', 'needs_role'],
      ['decision', 'needs_decision'],
      ['user', 'needs_user'],
    ] as const;
    for (const [needs, reason] of cases) {
      const result = buildDelegationResult(
        base({
          changedFiles: [],
          closing: closingOf(
            `Half done.\n<<step-done id="${ID}" status="returned" needs="${needs}">>\nOne request.`,
          ),
        }),
      );
      expect(result, needs).toMatchObject({ outcome: 'blocked', reason });
      expect(result.returned?.request, needs).toBe('One request.');
    }
  });

  it('lets the attribute win over a closing written in another language', () => {
    const result = buildDelegationResult(
      base({
        role: 'scout',
        changedFiles: [],
        closing: closingOf(
          `Non posso leggere i commit di payments-api.\n<<step-done id="${ID}" status="blocked" needs="shell">>\nServe una shell.`,
        ),
      }),
    );
    expect(result).toMatchObject({ outcome: 'blocked', reason: 'needs_shell' });
    expect(renderDelegationResult({ result })).not.toContain('a role that can run commands');
    expect(renderDelegationResult({ result })).toContain('it asks: Serve una shell.');
  });

  it('reads an old block with no needs as needs_user, whatever its text says about a shell', () => {
    expect(
      buildDelegationResult(
        base({
          closing: closingOf(`The mount is gone.\n<<step-done id="${ID}" status="blocked">>`),
        }),
      ),
    ).toMatchObject({ outcome: 'blocked', reason: 'needs_user' });
    expect(
      buildDelegationResult(
        base({
          closing: closingOf(`I have no shell here.\n<<step-done id="${ID}" status="blocked">>`),
        }),
      ),
    ).toMatchObject({ reason: 'needs_user' });
    expect(
      buildDelegationResult(
        base({
          closing: closingOf(
            `I have no shell here.\n<<step-done id="${ID}" status="returned" needs="decision">>`,
          ),
        }),
      ),
    ).toMatchObject({ reason: 'needs_decision' });
  });

  it('says a command was denied only when the app recorded a denied call', () => {
    const result = buildDelegationResult(
      base({
        role: 'implementer',
        deniedCalls: ['Bash', 'Bash'],
        closing: closingOf(
          `The push was denied by the permissions.\n<<step-done id="${ID}" status="returned" needs="shell">>\nOpen the pull request.`,
        ),
      }),
    );
    expect(result).toMatchObject({ outcome: 'blocked', reason: 'command_denied' });
    const text = renderDelegationResult({ result });
    expect(text).toContain('the app recorded 2 denied tool calls for this agent (Bash)');
    expect(text).toContain('outside the permission set of its job');
    expect(text).toContain('"publish":"push"');
    expect(text).not.toContain('a role that can run commands');
    expect(text).not.toContain('no shell');
  });

  it('writes no app reason for a shell need with no recorded denial', () => {
    const result = buildDelegationResult(
      base({
        changedFiles: [],
        closing: closingOf(
          `Docker is off.\n<<step-done id="${ID}" status="returned" needs="shell">>\nStart the database container.`,
        ),
      }),
    );
    expect(result).toMatchObject({ outcome: 'blocked', reason: 'needs_shell' });
    const text = renderDelegationResult({ result });
    expect(text).toContain('its own claim: the app saw no denied command');
    expect(text).toContain('it asks: Start the database container.');
    expect(text).not.toContain('permission set');
    expect(text).not.toContain('"publish":"push"');
    expect(text).not.toContain('a role that can');
  });

  it('settles a docker-off return that changed files as completed with a note and no reroute', () => {
    const result = buildDelegationResult(
      base({
        closing: closingOf(
          `Code written, the container is off.\n<<step-done id="${ID}" status="returned" needs="shell">>\nRun the integration suite.`,
        ),
      }),
    );
    expect(result).toMatchObject({ outcome: 'completed', reason: 'delivered_with_note' });
    const text = renderDelegationResult({ result });
    expect(text).toContain('its own claim: the app saw no denied command');
    expect(text).not.toContain('a role that can');
    expect(text).not.toContain('permission set');
  });

  it('keeps a denied shell need blocked even when files changed', () => {
    const result = buildDelegationResult(
      base({
        deniedCalls: ['Bash'],
        closing: closingOf(
          `Push refused.\n<<step-done id="${ID}" status="returned" needs="shell">>\nPush the branch.`,
        ),
      }),
    );
    expect(result).toMatchObject({ outcome: 'blocked', reason: 'command_denied' });
    expect(result.verified.deniedCalls).toEqual(['Bash']);
  });

  it('adds the writer line to a return that needs files changed', () => {
    const result = buildDelegationResult(
      base({
        role: 'scout',
        closing: closingOf(`Found it.\n<<step-done id="${ID}" status="returned" needs="writer">>`),
      }),
    );
    expect(renderDelegationResult({ result })).toContain('start an implementer in the same area');
  });

  it('keeps no return on a done result', () => {
    expect(buildDelegationResult(base()).returned).toBeUndefined();
  });

  it('settles an old blocked closing with no report as blocked, with no reroute to another role', () => {
    const result = buildDelegationResult(
      base({
        role: 'scout',
        isArtifactExpected: true,
        artifactPersistence: 'not_written',
        closing: closingOf(`I have no shell here.\n<<step-done id="${ID}" status="blocked">>`),
      }),
    );
    expect(result).toMatchObject({ outcome: 'blocked', reason: 'needs_user' });
    expect(renderDelegationResult({ result })).not.toContain('a role that can run commands');
  });

  it('fails a return with no needs and no report as a lost report', () => {
    const returned = base({
      role: 'scout',
      isArtifactExpected: true,
      closing: closingOf(`Partial.\n<<step-done id="${ID}" status="returned">>\nA shell.`),
    });
    expect(
      buildDelegationResult({ ...returned, artifactPersistence: 'not_written' }),
    ).toMatchObject({ outcome: 'failed', reason: 'report_missing' });
    expect(buildDelegationResult({ ...returned, artifactPersistence: 'failed' })).toMatchObject({
      outcome: 'failed',
      reason: 'artifact_persistence_failed',
    });
  });

  it('names the role a return asks for beside its request', () => {
    const result = buildDelegationResult(
      base({
        closing: closingOf(
          `Half done.\n<<step-done id="${ID}" status="returned" needs="role:planner">>\nPlease finish the next part.`,
        ),
      }),
    );
    const rendered = renderDelegationResult({ result });
    expect(rendered).toContain('it asks for the planner role');
    expect(rendered).toContain('it asks: Please finish the next part.');
  });

  it('reads a declared block as blocked, a cancelled process as stopped, a deadline as timed out', () => {
    expect(
      resolveDelegationOutcome({
        exit: 'ok',
        isTimedOut: false,
        closing: closingOf(`stuck\n<<step-done id="${ID}" status="blocked">>`),
        artifactCount: 0,
        artifactPersistence: 'not_applicable',
        isArtifactExpected: false,
      }).outcome,
    ).toBe('blocked');
    expect(
      resolveDelegationOutcome({
        exit: 'cancelled',
        isTimedOut: false,
        closing: null,
        artifactCount: 0,
        artifactPersistence: 'not_applicable',
        isArtifactExpected: false,
      }).outcome,
    ).toBe('stopped');
    expect(
      resolveDelegationOutcome({
        exit: 'unknown',
        isTimedOut: true,
        closing: null,
        artifactCount: 0,
        artifactPersistence: 'not_applicable',
        isArtifactExpected: false,
      }).outcome,
    ).toBe('timed_out');
  });

  it('leaves the cost unknown when no cost was recorded, never a ceiling', () => {
    const result = buildDelegationResult(base({ costUsd: null }));
    expect(result.cost).toEqual({ usd: null, basis: 'estimate' });
    expect(renderDelegationResult({ result })).toContain('s, cost unknown');
    expect(buildDelegationResult(base({ costUsd: 7.5 })).cost).toEqual({
      usd: 7.5,
      basis: 'reported',
    });
    expect(buildDelegationResult(base()).cost).toEqual({ usd: 0.42, basis: 'reported' });
  });

  it('renders the result for Auto with the facts the harness verified', () => {
    const text = renderDelegationResult({ result: buildDelegationResult(base()) });
    expect(text).toContain('implementer agent-implementer-1 (delegation-1): completed');
    expect(text).toContain('changed files: src/ledger.ts (attempt)');
    expect(text).toContain('cost 0.42 USD (reported)');
  });

  it('tells Auto when the branch moved online and when that is unknown, and omits it otherwise', () => {
    const remote = (status: 'moved' | 'unknown' | 'unchanged') => ({
      status,
      branch: 'ak/ledger-export',
      before: 'aaa111',
      after: status === 'moved' ? 'bbb222' : 'aaa111',
    });
    const render = (params: Partial<BuildResultParams>) =>
      renderDelegationResult({ result: buildDelegationResult(base(params)) });
    expect(render({ remote: remote('moved') })).toContain(
      'The branch changed online while this agent worked (ak/ledger-export)',
    );
    expect(render({ remote: remote('unknown') })).toContain('could not be read (ak/ledger-export)');
    expect(render({ remote: remote('unchanged') })).not.toContain('online');
    expect(render({})).not.toContain('online');
    expect(buildDelegationResult(base({ remote: null })).verified).not.toHaveProperty('remote');
  });

  it('leads with the name of the agent when it has one', () => {
    const text = renderDelegationResult({
      result: buildDelegationResult(base()),
      label: 'Implementer 2',
    });
    expect(
      text.startsWith('- Implementer 2 (implementer agent-implementer-1, delegation-1): completed'),
    ).toBe(true);
  });
});

describe('a close that claims commits with nothing attributed', () => {
  const claim = closingOf(
    `<<outcome>>Committed the retry cap on fix/pay-1<</outcome>>\n<<step-done id="${ID}">>`,
  );

  it('tells the Lead that the app attributes no changed file to it', () => {
    const rendered = renderDelegationResult({
      result: buildDelegationResult(base({ closing: claim, changedFiles: [] })),
    });

    expect(rendered).toContain('it says it committed, but the app sees no changed file');
  });

  it('stays silent when files are attributed or the role does not write', () => {
    const withFiles = renderDelegationResult({
      result: buildDelegationResult(base({ closing: claim })),
    });
    const scout = renderDelegationResult({
      result: buildDelegationResult(base({ closing: claim, changedFiles: [], role: 'scout' })),
    });

    expect(withFiles).not.toContain('sees no changed file');
    expect(scout).not.toContain('sees no changed file');
  });
});
