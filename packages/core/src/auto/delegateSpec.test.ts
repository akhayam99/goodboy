import { describe, expect, it } from 'vitest';
import {
  DELEGATE_CONTINUE_REASON,
  DELEGATE_DEFAULT_REASON,
  parseDelegateSpec,
} from './delegateSpec';

const spec = (value: unknown): string => JSON.stringify(value);

describe('parsing the spec of an agent delegate call', () => {
  it('preserves explicit confirmation and includes it in the request identity', () => {
    const child = { role: 'scout', task: 'read ledger-core', reason: 'find the callers' };
    const normal = parseDelegateSpec({ text: JSON.stringify([child]) });
    const confirmed = parseDelegateSpec({ text: JSON.stringify([{ ...child, confirm: true }]) });
    expect(normal).toMatchObject({ kind: 'ok', children: [{ shouldConfirm: false }] });
    expect(confirmed).toMatchObject({ kind: 'ok', children: [{ shouldConfirm: true }] });
    expect(confirmed).not.toEqual(normal);
    expect(parseDelegateSpec({ text: JSON.stringify([{ ...child, confirm: false }]) })).toEqual(
      normal,
    );
  });

  it('ignores a solo flag: the app decides solo from the facts', () => {
    const child = { role: 'implementer', task: 'fix ledger-core', reason: 'a small change' };
    const normal = parseDelegateSpec({ text: JSON.stringify([child]) });

    expect(parseDelegateSpec({ text: JSON.stringify([{ ...child, solo: true }]) })).toEqual(normal);
  });

  it('reads more as a boolean only and includes it in the request identity', () => {
    const child = { role: 'implementer', task: 'fix ledger-core', reason: 'a first part' };
    const normal = parseDelegateSpec({ text: JSON.stringify([child]) });
    const more = parseDelegateSpec({ text: JSON.stringify([{ ...child, more: true }]) });

    expect(more).toMatchObject({ kind: 'ok', children: [{ isMore: true }] });
    expect(more).not.toEqual(normal);
    for (const value of ['true', 1, 'yes', null]) {
      expect(parseDelegateSpec({ text: JSON.stringify([{ ...child, more: value }]) })).toEqual(
        normal,
      );
    }
  });

  it('reads the step a child works and includes it in the request identity', () => {
    const child = { role: 'implementer', task: 'fix ledger-core', reason: 'step two' };
    const plain = parseDelegateSpec({ text: JSON.stringify([child]) });
    const stepped = parseDelegateSpec({ text: JSON.stringify([{ ...child, step: '2' }]) });

    expect(plain).toMatchObject({ kind: 'ok', children: [{ step: null }] });
    expect(stepped).toMatchObject({ kind: 'ok', children: [{ step: '2' }] });
    expect(stepped).not.toEqual(plain);
  });

  it('reads the attachments a child needs and includes them in the request identity', () => {
    const child = { role: 'implementer', task: 'fix ledger-core', reason: 'a small change' };
    const plain = parseDelegateSpec({ text: JSON.stringify([child]) });
    const named = parseDelegateSpec({
      text: JSON.stringify([{ ...child, attachments: ['a1', 'checkout-error.png'] }]),
    });

    expect(plain).toMatchObject({ kind: 'ok' });
    expect(named).toMatchObject({
      kind: 'ok',
      children: [{ attachmentNames: ['a1', 'checkout-error.png'] }],
    });
    expect(named).not.toEqual(plain);
  });

  it('reads a confirmation flag that is not a boolean and says how it read it', () => {
    expect(
      parseDelegateSpec({
        text: JSON.stringify([
          { role: 'scout', task: 'read ledger-core', reason: 'read', confirm: 'true' },
        ]),
      }),
    ).toMatchObject({
      kind: 'ok',
      children: [{ shouldConfirm: true, notes: [expect.stringContaining('read as true')] }],
    });
    expect(
      parseDelegateSpec({
        text: JSON.stringify([
          { role: 'scout', task: 'read ledger-core', reason: 'read', confirm: 'maybe' },
        ]),
      }),
    ).toMatchObject({ kind: 'ok', children: [{ shouldConfirm: false }] });
  });

  it('reads the branch a writer gets for itself and includes it in the request identity', () => {
    const child = { role: 'implementer', task: 'fix ledger-core', reason: 'its own branch' };
    const plain = parseDelegateSpec({ text: spec([child]) });
    const own = parseDelegateSpec({ text: spec([{ ...child, branch: ' fix/export-totals ' }]) });

    expect(own).toMatchObject({ kind: 'ok', children: [{ branch: 'fix/export-totals' }] });
    expect(plain.kind === 'ok' && own.kind === 'ok' && plain.hash !== own.hash).toBe(true);
    expect(parseDelegateSpec({ text: spec([{ ...child, branch: '' }]) })).toEqual(plain);
  });

  it('refuses a branch git would not take', () => {
    const child = { role: 'implementer', task: 'fix ledger-core', reason: 'its own branch' };
    for (const branch of ['two words', '../up', '-x', 7]) {
      expect(parseDelegateSpec({ text: spec([{ ...child, branch }]) })).toMatchObject({
        kind: 'refused',
        code: 'spec_invalid',
      });
    }
  });

  it('refuses a branch on a continue and says how to move the work', () => {
    expect(
      parseDelegateSpec({ text: spec([{ continue: 'delegation-acme', branch: 'fix/totals' }]) }),
    ).toMatchObject({
      kind: 'refused',
      message: expect.stringContaining('"replaces":"delegation-acme"'),
    });
  });

  it('keeps the confirmation flag on a retry request', () => {
    expect(
      parseDelegateSpec({
        text: JSON.stringify([{ retryOf: 'delegation-acme', reason: 'try again', confirm: true }]),
      }),
    ).toMatchObject({
      kind: 'ok',
      children: [{ retryOf: 'delegation-acme', shouldConfirm: true }],
    });
  });

  it('reads a children list and hashes it the same way every time', () => {
    const text = spec({
      children: [
        { role: 'scout', task: 'find the ledger-core exports', reason: 'read only search' },
      ],
    });
    const first = parseDelegateSpec({ text });
    const second = parseDelegateSpec({ text });
    expect(first.kind).toBe('ok');
    expect(first).toEqual(second);
  });

  it('accepts a bare list and gives the same hash as the wrapped form', () => {
    const child = { role: 'planner', task: 'plan the rollout', reason: 'needs a plan first' };
    const wrapped = parseDelegateSpec({ text: spec({ children: [child] }) });
    const bare = parseDelegateSpec({ text: spec([child]) });
    expect(bare).toEqual(wrapped);
  });

  it('starts the nearest role for a name that is close to one, and says so', () => {
    for (const [given, role] of [
      ['debugger', 'investigator'],
      ['implmenter', 'implementer'],
      ['Developer', 'implementer'],
      ['ci fixer', 'ci-fixer'],
    ] as const) {
      const outcome = parseDelegateSpec({
        text: spec({ children: [{ role: given, task: 'x', reason: 'y' }] }),
      });
      expect(outcome).toMatchObject({
        kind: 'ok',
        children: [{ role, notes: [expect.stringContaining(`started as ${role}`)] }],
      });
    }
  });

  it('starts a scout for a name that is near none of the closed set, and says so', () => {
    const outcome = parseDelegateSpec({
      text: spec({ children: [{ role: 'wizard', task: 'x', reason: 'y' }] }),
    });
    expect(outcome).toMatchObject({
      kind: 'ok',
      children: [{ role: 'scout', notes: [expect.stringContaining('"wizard" is not a job')] }],
    });
  });

  it('starts a scout for the Generalist and custom names instead of refusing them', () => {
    for (const role of ['custom', 'generic', 'auto', 'report', 'wireframe', 'resolver']) {
      const outcome = parseDelegateSpec({
        text: spec({ children: [{ role, task: 'x', reason: 'y' }] }),
      });
      expect(outcome).toMatchObject({ kind: 'ok', children: [{ role: expect.any(String) }] });
    }
  });

  it('starts a scout when no job is given, and needs a task on a new piece of work', () => {
    const noRole = parseDelegateSpec({ text: spec([{ task: 'x', reason: 'y' }]) });
    const noTask = parseDelegateSpec({ text: spec([{ role: 'scout', reason: 'y' }]) });
    const noReason = parseDelegateSpec({ text: spec([{ role: 'scout', task: 'x' }]) });
    expect(noRole).toMatchObject({
      kind: 'ok',
      children: [{ role: 'scout', notes: [expect.stringContaining('no job was given')] }],
    });
    expect(noTask).toMatchObject({ kind: 'refused', code: 'spec_invalid' });
    expect(noReason).toMatchObject({
      kind: 'ok',
      children: [{ reason: DELEGATE_DEFAULT_REASON }],
    });
  });

  it('lets a revise leave out the role and the task', () => {
    const outcome = parseDelegateSpec({
      text: spec([
        {
          reason: 'the user asked for a change',
          revises: { artifactId: 'artifact-plan', expectedRevision: 2 },
          changeFrom: ['outbox-user-1'],
        },
      ]),
    });
    expect(outcome).toMatchObject({
      kind: 'ok',
      children: [
        {
          role: null,
          revises: { artifactId: 'artifact-plan', expectedRevision: 2 },
          changeFrom: ['outbox-user-1'],
        },
      ],
    });
  });

  it('refuses a revise without a positive whole revision and names the shape', () => {
    for (const expectedRevision of [0, 1.5, 'two', '']) {
      const outcome = parseDelegateSpec({
        text: spec([{ reason: 'r', revises: { artifactId: 'artifact-plan', expectedRevision } }]),
      });
      expect(outcome).toMatchObject({ kind: 'refused', code: 'spec_invalid' });
      expect(outcome.kind === 'refused' ? outcome.message : '').toContain(
        '"revises":{"artifactId":"<artifact id>","expectedRevision":<version number>}',
      );
    }
  });

  it('reads the revise shapes a Lead writes and leaves the version to the latest when missing', () => {
    const shapes: ReadonlyArray<Readonly<{ value: unknown; revision: number | null }>> = [
      { value: { artifactId: 'artifact-plan', expectedRevision: 1 }, revision: 1 },
      { value: { artifactId: 'artifact-plan', revision: 1 }, revision: 1 },
      { value: { artifactId: 'artifact-plan', version: 'v1' }, revision: 1 },
      { value: { artifactId: 'artifact-plan', expectedRevision: '1' }, revision: 1 },
      { value: { artifactId: 'artifact-plan' }, revision: null },
      { value: 'artifact-plan', revision: null },
    ];
    for (const { value, revision } of shapes) {
      const outcome = parseDelegateSpec({
        text: spec([{ revises: value, changeFrom: ['outbox-user-1'], task: 'start over' }]),
      });
      expect(outcome).toMatchObject({
        kind: 'ok',
        children: [
          {
            revises: { artifactId: 'artifact-plan', expectedRevision: revision },
            reason: 'The user asked for changes to this artifact.',
          },
        ],
      });
    }
  });

  it('reads a revise that also names a retry as the revise', () => {
    const outcome = parseDelegateSpec({
      text: spec([
        {
          retryOf: 'delegation-planner-1',
          revises: { artifactId: 'artifact-plan', expectedRevision: 1 },
          changeFrom: ['outbox-user-1'],
          reason: 'the first replan failed',
        },
      ]),
    });
    expect(outcome).toMatchObject({
      kind: 'ok',
      children: [{ retryOf: null, revises: { artifactId: 'artifact-plan', expectedRevision: 1 } }],
    });
  });

  it('refuses text that is not json or has no children list', () => {
    expect(parseDelegateSpec({ text: 'not json' })).toMatchObject({
      kind: 'refused',
      code: 'spec_invalid',
    });
    expect(parseDelegateSpec({ text: spec({ nope: [] }) })).toMatchObject({
      kind: 'refused',
      code: 'spec_invalid',
    });
  });

  it('reports every bad child with its slot', () => {
    const outcome = parseDelegateSpec({
      text: spec([
        { role: 'scout', task: 'ok', reason: 'ok' },
        { role: 'scout', reason: 'no task' },
        'text',
      ]),
    });
    expect(outcome).toMatchObject({
      kind: 'ok',
      slots: [0],
      children: [{ role: 'scout' }],
      refused: [
        { slot: 1, code: 'spec_invalid' },
        { slot: 2, code: 'spec_invalid' },
      ],
    });
  });

  it('refuses the whole spec when no child is valid', () => {
    const outcome = parseDelegateSpec({
      text: spec([{ role: 'scout', reason: 'y' }, 'text']),
    });
    expect(outcome).toMatchObject({
      kind: 'refused',
      perChild: [{ slot: 0 }, { slot: 1 }],
    });
  });

  it('caps long text and de-duplicates artifact ids', () => {
    const outcome = parseDelegateSpec({
      text: spec([
        {
          role: 'implementer',
          task: 'x'.repeat(20_000),
          reason: 'r'.repeat(900),
          artifacts: ['a', 'a', ' b ', '', 7],
          mount: 'mount-harborline',
        },
      ]),
    });
    expect(outcome.kind).toBe('ok');
    if (outcome.kind !== 'ok') {
      return;
    }
    const child = outcome.children[0];
    expect(child?.task.length).toBe(8_000);
    expect(child?.reason.length).toBe(240);
    expect(child?.artifactIds).toEqual(['a', 'b']);
    expect(child?.mount).toBe('mount-harborline');
  });

  it('reads the area a block names, ahead of the mount alias', () => {
    const outcome = parseDelegateSpec({
      text: spec([
        {
          role: 'implementer',
          task: 'cap the retries',
          reason: 'why',
          area: 'payments-api',
          mount: 'mount-harborline',
        },
      ]),
    });
    expect(outcome.kind === 'ok' && outcome.children[0]?.mount).toBe('payments-api');
  });

  it('changes the hash when any field changes', () => {
    const base = { role: 'scout', task: 'look', reason: 'why' };
    const one = parseDelegateSpec({ text: spec([base]) });
    const two = parseDelegateSpec({ text: spec([{ ...base, task: 'look again' }]) });
    expect(one.kind === 'ok' && two.kind === 'ok' && one.hash !== two.hash).toBe(true);
  });

  it('reads a retry that names an earlier delegation and a reason only', () => {
    const outcome = parseDelegateSpec({
      text: spec([
        { retryOf: 'delegation-scout-1', reason: 'the mount is free now', model: 'sonnet' },
      ]),
    });
    expect(outcome).toMatchObject({
      kind: 'ok',
      children: [{ retryOf: 'delegation-scout-1', role: null, task: '', model: 'sonnet' }],
    });
  });

  it('reads the delegation a child replaces and keeps it in the request identity', () => {
    const child = { role: 'planner', task: 'choose the export shape', reason: 'a choice first' };
    const plain = parseDelegateSpec({ text: spec([child]) });
    const replacing = parseDelegateSpec({
      text: spec([{ ...child, replaces: 'delegation-acme-1' }]),
    });
    expect(replacing).toMatchObject({
      kind: 'ok',
      children: [{ role: 'planner', replaces: 'delegation-acme-1' }],
    });
    expect(plain).toMatchObject({ kind: 'ok', children: [{ replaces: null }] });
    expect(plain.kind === 'ok' && replacing.kind === 'ok' && plain.hash !== replacing.hash).toBe(
      true,
    );
  });

  it('ignores what a continue cannot change and says which fields it dropped', () => {
    for (const extra of [
      { mount: 'mount-harborline' },
      { replaces: 'delegation-acme-1' },
      { artifacts: ['artifact-plan-1'] },
      { weight: 'heavy' },
    ]) {
      const [key] = Object.keys(extra);
      const outcome = parseDelegateSpec({
        text: spec([{ retryOf: 'delegation-scout-1', reason: 'again', task: 'go on', ...extra }]),
      });
      expect(outcome).toMatchObject({
        kind: 'ok',
        children: [
          {
            retryOf: 'delegation-scout-1',
            task: 'go on',
            mount: null,
            replaces: null,
            artifactIds: [],
            difficulty: null,
            notes: [expect.stringContaining(`"${String(key)}" was ignored`)],
          },
        ],
      });
    }
  });

  it('names every ignored field of a continue in one line', () => {
    const outcome = parseDelegateSpec({
      text: spec([
        { retryOf: 'delegation-scout-1', reason: 'again', artifacts: ['a'], weight: 'light' },
      ]),
    });
    expect(outcome).toMatchObject({
      kind: 'ok',
      children: [{ notes: [expect.stringContaining('"artifacts", "weight" were ignored')] }],
    });
  });

  it('reads new instructions on a retry as its task and hashes them apart', () => {
    const plain = parseDelegateSpec({
      text: spec([{ retryOf: 'delegation-scout-1', reason: 'go on' }]),
    });
    const told = parseDelegateSpec({
      text: spec([
        { retryOf: 'delegation-scout-1', reason: 'go on', task: 'Also read notify-relay.' },
      ]),
    });
    expect(told).toMatchObject({
      kind: 'ok',
      children: [{ retryOf: 'delegation-scout-1', role: null, task: 'Also read notify-relay.' }],
    });
    expect(plain.kind === 'ok' && told.kind === 'ok' && plain.hash !== told.hash).toBe(true);
  });

  it('drops a role, a publish and facts on a retry instead of refusing it', () => {
    const plain = parseDelegateSpec({
      text: spec([{ retryOf: 'delegation-a', reason: 'again', task: 'x' }]),
    });
    const extras = parseDelegateSpec({
      text: spec([
        {
          retryOf: 'delegation-a',
          reason: 'again',
          task: 'x',
          role: 'implementer',
          publish: 'push',
          facts: ['m1'],
        },
      ]),
    });
    expect(extras).toMatchObject({
      kind: 'ok',
      children: [{ retryOf: 'delegation-a', role: null, publish: null, facts: [] }],
    });
    expect(plain.kind === 'ok' && extras.kind === 'ok' && plain.hash === extras.hash).toBe(true);
  });

  it('defaults the reason of a retry and hashes it apart from the work it repeats', () => {
    const noReason = parseDelegateSpec({ text: spec([{ retryOf: 'delegation-scout-1' }]) });
    expect(noReason).toMatchObject({
      kind: 'ok',
      children: [{ reason: DELEGATE_CONTINUE_REASON }],
    });
    const one = parseDelegateSpec({ text: spec([{ retryOf: 'delegation-a', reason: 'r' }]) });
    const two = parseDelegateSpec({ text: spec([{ retryOf: 'delegation-b', reason: 'r' }]) });
    expect(one.kind === 'ok' && two.kind === 'ok' && one.hash !== two.hash).toBe(true);
  });

  it('reads a publish of push or force, as a word or an object', () => {
    const base = { role: 'implementer', task: 'fix ledger-core', reason: 'a code change' };
    const word = parseDelegateSpec({ text: spec([{ ...base, publish: 'force' }]) });
    const object = parseDelegateSpec({
      text: spec([
        {
          ...base,
          publish: { mode: 'force', reviewer: 'artifact-report-1', changesContent: true },
        },
      ]),
    });
    const none = parseDelegateSpec({ text: spec([base]) });
    expect(word).toMatchObject({
      kind: 'ok',
      children: [{ publish: { mode: 'force', reviewerReportId: null } }],
    });
    expect(object).toMatchObject({
      kind: 'ok',
      children: [
        {
          publish: { mode: 'force', reviewerReportId: 'artifact-report-1' },
        },
      ],
    });
    expect(none).toMatchObject({ kind: 'ok', children: [{ publish: null }] });
    expect(word.kind === 'ok' && none.kind === 'ok' && word.hash !== none.hash).toBe(true);
  });

  it('keeps the hash of a spec with a publish as the earlier releases stored it', () => {
    const outcome = parseDelegateSpec({
      text: spec([
        { role: 'implementer', task: 'fix ledger-core', reason: 'a code change', publish: 'push' },
      ]),
    });
    expect(outcome.kind === 'ok' ? outcome.hash : '').toBe(
      '768dbdf4a2add8242768e0d2e27540d7f6a08b8597fd64f3605d4e3b950a4d41',
    );
  });

  it('refuses a publish that is not push or force', () => {
    const base = { role: 'implementer', task: 'fix ledger-core', reason: 'a code change' };
    for (const publish of ['merge', { mode: 'delete' }, 7]) {
      const outcome = parseDelegateSpec({ text: spec([{ ...base, publish }]) });
      expect(outcome).toMatchObject({ kind: 'refused', code: 'spec_invalid' });
    }
  });

  it('reads the decisions a child needs and leaves the hash of a spec without them alone', () => {
    const base = { role: 'implementer', task: 'fix ledger-core', reason: 'a code change' };
    const plain = parseDelegateSpec({ text: spec([base]) });
    const withIds = parseDelegateSpec({
      text: spec([{ ...base, decisions: ['D27', ' D27 ', 'D3', '', 7] }]),
    });
    expect(withIds).toMatchObject({ kind: 'ok', children: [{ decisions: ['D27', 'D3'] }] });
    expect(plain).toMatchObject({ kind: 'ok', children: [{ decisions: [] }] });
    expect(plain.kind === 'ok' && withIds.kind === 'ok' && plain.hash !== withIds.hash).toBe(true);
  });

  it('ignores decisions on a retry', () => {
    const retry = parseDelegateSpec({
      text: spec([{ retryOf: 'delegation-a', reason: 'again', decisions: ['D27'] }]),
    });
    expect(retry).toMatchObject({ kind: 'ok', children: [{ decisions: [] }] });
  });

  it('reads an optional title of eight words at most and keeps old specs hashing the same', () => {
    const base = { role: 'scout', task: 'find the payments-api retry cap', reason: 'reading' };
    const plain = parseDelegateSpec({ text: spec([base]) });
    const titled = parseDelegateSpec({
      text: spec([
        { ...base, title: '  Find the retry cap in payments-api and the ledger-core  ' },
      ]),
    });
    const blank = parseDelegateSpec({ text: spec([{ ...base, title: '  ' }]) });
    expect(plain).toMatchObject({ kind: 'ok', children: [{ title: null }] });
    expect(blank).toEqual(plain);
    expect(titled).toMatchObject({
      kind: 'ok',
      children: [{ title: 'Find the retry cap in payments-api and the' }],
    });
    expect(plain.kind === 'ok' && titled.kind === 'ok' && plain.hash !== titled.hash).toBe(true);
  });

  it('reads an optional roleReason and keeps old specs hashing the same', () => {
    const base = { role: 'implementer', task: 'Add tests for notify-relay', reason: 'code' };
    const plain = parseDelegateSpec({ text: spec([base]) });
    const kept = parseDelegateSpec({
      text: spec([{ ...base, roleReason: 'The tests need a code change first.' }]),
    });
    const blank = parseDelegateSpec({ text: spec([{ ...base, roleReason: ' ' }]) });
    expect(plain).toMatchObject({ kind: 'ok', children: [{ roleReason: null }] });
    expect(blank).toEqual(plain);
    expect(kept).toMatchObject({
      kind: 'ok',
      children: [{ roleReason: 'The tests need a code change first.' }],
    });
    expect(plain.kind === 'ok' && kept.kind === 'ok' && plain.hash !== kept.hash).toBe(true);
  });

  it('reads the modelReason of a pick, caps it and keeps old specs hashing the same', () => {
    const base = {
      role: 'scout',
      task: 'Find the retry cap in payments-api',
      reason: 'read only search',
      provider: 'codex',
      model: 'gpt-6.1-sol',
    };
    const plain = parseDelegateSpec({ text: spec([base]) });
    const said = parseDelegateSpec({
      text: spec([{ ...base, modelReason: 'Codex has the most room left.' }]),
    });
    const long = parseDelegateSpec({ text: spec([{ ...base, modelReason: 'x'.repeat(400) }]) });
    const blank = parseDelegateSpec({ text: spec([{ ...base, modelReason: ' ' }]) });
    expect(plain).toMatchObject({ kind: 'ok', children: [{ modelReason: null }] });
    expect(blank).toEqual(plain);
    expect(said).toMatchObject({
      kind: 'ok',
      children: [{ modelReason: 'Codex has the most room left.' }],
    });
    expect(long.kind === 'ok' ? long.children[0]?.modelReason?.length : 0).toBe(240);
    expect(plain.kind === 'ok' && said.kind === 'ok' && plain.hash !== said.hash).toBe(true);
  });

  it('reads the modelReason of a retry that picks again', () => {
    const retry = parseDelegateSpec({
      text: spec([
        {
          retryOf: 'delegation-a',
          reason: 'again',
          provider: 'cursor',
          model: 'auto',
          modelReason: 'A light read fits Cursor Auto.',
        },
      ]),
    });
    expect(retry).toMatchObject({
      kind: 'ok',
      children: [{ retryOf: 'delegation-a', modelReason: 'A light read fits Cursor Auto.' }],
    });
  });

  it('ignores a title on a retry', () => {
    const retry = parseDelegateSpec({
      text: spec([{ retryOf: 'delegation-a', reason: 'again', title: 'Fix it again' }]),
    });
    expect(retry).toMatchObject({ kind: 'ok', children: [{ title: null }] });
  });

  describe('the weight and the effort a Lead asks for', () => {
    const child = { role: 'reviewer', task: 'review ledger-core', reason: 'a large diff' };

    it('reads the weight and still reads the old difficulty word', () => {
      const weighted = parseDelegateSpec({ text: spec([{ ...child, weight: 'heavy' }]) });
      const old = parseDelegateSpec({ text: spec([{ ...child, difficulty: 'heavy' }]) });

      expect(weighted).toMatchObject({ kind: 'ok', children: [{ difficulty: 'heavy' }] });
      expect(old).toMatchObject({ kind: 'ok', children: [{ difficulty: 'heavy' }] });
    });

    it('takes the weight over the difficulty when a Lead writes both', () => {
      const both = parseDelegateSpec({
        text: spec([{ ...child, weight: 'light', difficulty: 'heavy' }]),
      });

      expect(both).toMatchObject({ kind: 'ok', children: [{ difficulty: 'light' }] });
    });

    it('keeps an effort the registry knows, in lower case, and nothing ignored', () => {
      const asked = parseDelegateSpec({ text: spec([{ ...child, effort: 'High' }]) });

      expect(asked).toMatchObject({ kind: 'ok', children: [{ effort: 'high' }] });
      expect(asked.kind === 'ok' ? asked.children[0]?.ignoredEffort : 'refused').toBeUndefined();
    });

    it('ignores an effort the registry does not know and keeps its words to tell the Lead', () => {
      const asked = parseDelegateSpec({ text: spec([{ ...child, effort: 'ultra' }]) });

      expect(asked).toMatchObject({
        kind: 'ok',
        children: [{ effort: null, ignoredEffort: 'ultra' }],
      });
    });

    it('leaves the effort empty when the Lead wrote none', () => {
      const asked = parseDelegateSpec({ text: spec([child]) });

      expect(asked).toMatchObject({ kind: 'ok', children: [{ effort: null }] });
    });

    it('hashes an asked effort apart from none', () => {
      const none = parseDelegateSpec({ text: spec([child]) });
      const asked = parseDelegateSpec({ text: spec([{ ...child, effort: 'high' }]) });

      expect(none.kind === 'ok' ? none.hash : '').not.toBe(asked.kind === 'ok' ? asked.hash : '');
    });

    it('ignores a weight on a retry', () => {
      const retry = parseDelegateSpec({
        text: spec([{ retryOf: 'delegation-a', reason: 'again', weight: 'heavy' }]),
      });

      expect(retry).toMatchObject({ kind: 'ok', children: [{ difficulty: null }] });
    });
  });
});
