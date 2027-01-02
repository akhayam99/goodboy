import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ADVISORY_PROOFS, RELEASE_PROOFS, TEST_PROOFS } from './lib/releaseProofs.mjs';
import { proofLine, workflowFileOf } from './lib/treeProof.mjs';
import {
  advisoryLines,
  isTestedAlready,
  readerOf,
  rerunLines,
  waitForProofs,
} from './tree-proof.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'acme/ledger-core';
const COMMIT = { sha: 'merge', tree: 'tree-1', parent: 'before' };
const PROOFS = [
  { workflow: 'ci.yml', job: 'desktop tests 1/1', step: 'test' },
  { workflow: 'rust.yml', job: 'rust', step: 'test' },
];
const quiet = () => undefined;

const MAIN_MOVED_AT = '2026-12-31T05:00:00Z';
const RUN_AT = '2026-12-31T06:00:00Z';

const pullOf = (extra = {}) => ({
  number: 318,
  merge_commit_sha: 'merge',
  merged_at: '2026-12-31T07:19:47Z',
  base: { ref: 'main', repo: { full_name: REPO } },
  head: { sha: 'head', repo: { full_name: REPO } },
  ...extra,
});

const runOf = ({ id, sha = 'head', file, ...extra }) => ({
  id,
  run_attempt: 1,
  head_sha: sha,
  path: `.github/workflows/${file}`,
  event: 'pull_request',
  status: 'completed',
  created_at: RUN_AT,
  head_repository: { full_name: REPO },
  ...extra,
});

const greenJobOf = ({ job, step }) => ({
  name: job,
  conclusion: 'success',
  steps: [{ name: step, conclusion: 'success' }],
});

const greenRunsOf = ({ proofs, sha }) => {
  const files = [...new Set(proofs.map(({ workflow }) => workflow))];
  return files.map((file, index) => ({
    run: runOf({ id: index + 1, file, sha }),
    jobs: proofs.filter(({ workflow }) => workflow === file).map(greenJobOf),
  }));
};

const githubOf = ({
  pulls = [pullOf()],
  pullsOfHead = pulls,
  events = [{ event: 'merged' }],
  tree = 'tree-1',
  behind = 0,
  aheadOfMain = 0,
  runs = [],
}) => {
  const asked = [];
  const read = async ({ path }) => {
    asked.push(path);
    if (path.includes('/commits/head/pulls?')) {
      return pullsOfHead;
    }
    if (path.includes('/pulls?')) {
      return pulls;
    }
    if (path.includes('/issues/318/events?')) {
      return events;
    }
    if (path.includes('/git/commits/')) {
      return { tree: { sha: tree }, committer: { date: MAIN_MOVED_AT } };
    }
    if (path.includes('/compare/main...')) {
      return { ahead_by: aheadOfMain };
    }
    if (path.includes('/compare/')) {
      return { behind_by: behind };
    }
    const sha = /head_sha=([^&]+)/.exec(path)?.[1];
    if (sha !== undefined) {
      return { workflow_runs: runs.map(({ run }) => run).filter((run) => run.head_sha === sha) };
    }
    const id = Number(/runs\/(\d+)\/jobs/.exec(path)?.[1]);
    return { jobs: runs.find(({ run }) => run.id === id)?.jobs ?? [] };
  };
  return { read, asked };
};

const isTested = ({ ...github }) =>
  isTestedAlready({ read: githubOf(github).read, repo: REPO, commit: COMMIT, log: quiet });

const allGreen = () => greenRunsOf({ proofs: TEST_PROOFS });

describe('a tree that a pull request already tested', () => {
  it('is known by the same tree, a head that holds the parent and every test green', async () => {
    assert.equal(await isTested({ runs: allGreen() }), true);
  });

  it('is unknown when the tree differs or the head is behind main', async () => {
    assert.equal(await isTested({ runs: allGreen(), tree: 'tree-2' }), false);
    assert.equal(await isTested({ runs: allGreen(), behind: 1 }), false);
  });

  it('is unknown without exactly one merged pull request of this repository', async () => {
    const runs = allGreen();
    assert.equal(await isTested({ runs, pulls: [] }), false);
    assert.equal(await isTested({ runs, pulls: [pullOf(), pullOf()] }), false);
    assert.equal(await isTested({ runs, pulls: [pullOf({ merged_at: null })] }), false);
    assert.equal(await isTested({ runs, pulls: [pullOf({ merge_commit_sha: 'x' })] }), false);
    const fork = { sha: 'head', repo: { full_name: 'northwind/ledger-core' } };
    assert.equal(await isTested({ runs, pulls: [pullOf({ head: fork })] }), false);
  });

  it('is unknown when the base of the pull request was changed, or is not main', async () => {
    const runs = allGreen();
    for (const event of [
      'base_ref_changed',
      'base_ref_force_pushed',
      'automatic_base_change_succeeded',
    ]) {
      assert.equal(
        await isTested({ runs, events: [{ event: 'merged' }, { event }] }),
        false,
        event,
      );
    }
    const other = { ref: 'ak/rel-0.78.0', repo: { full_name: REPO } };
    assert.equal(await isTested({ runs, pulls: [pullOf({ base: other })] }), false);
  });

  it('is unknown when its head belongs to another pull request too', async () => {
    const runs = allGreen();
    const open = pullOf({ number: 319, merged_at: null, merge_commit_sha: null });
    assert.equal(await isTested({ runs, pullsOfHead: [pullOf(), open] }), false);
    assert.equal(await isTested({ runs, pullsOfHead: [open] }), false);
  });

  it('is unknown when main moved after the run', async () => {
    const before = allGreen().map((entry) => ({
      ...entry,
      run: { ...entry.run, created_at: '2026-12-31T04:59:59Z' },
    }));
    assert.equal(await isTested({ runs: before }), false);
  });

  it('is unknown when one test is red, missing or never ran', async () => {
    const changeFirst = (change) => {
      const [first, ...rest] = allGreen();
      const [job, ...jobs] = first.jobs;
      return [{ ...first, jobs: [...change(job), ...jobs] }, ...rest];
    };
    const red = changeFirst((job) => [{ ...job, conclusion: 'failure' }]);
    const absent = changeFirst(() => []);
    const related = changeFirst((job) => [{ ...job, name: `${job.name} (related)` }]);
    const skipped = changeFirst((job) => [
      { ...job, steps: [{ ...job.steps[0], conclusion: 'skipped' }] },
    ]);
    for (const runs of [red, absent, related, skipped]) {
      assert.equal(await isTested({ runs }), false);
    }
  });

  it('does not count a run of a fork, of another workflow or of an event we do not know', async () => {
    const withRun = (extra) =>
      allGreen().map((entry) => ({ ...entry, run: { ...entry.run, ...extra } }));
    for (const extra of [
      { head_repository: { full_name: 'northwind/ledger-core' } },
      { path: '.github/workflows/copy.yml' },
      { path: 'dynamic/ci.yml' },
      { event: 'pull_request_target' },
      { event: 'push' },
    ]) {
      assert.equal(await isTested({ runs: withRun(extra) }), false);
    }
  });

  it('is unknown when GitHub does not answer', async () => {
    const read = async () => {
      throw new Error('GitHub answered 502');
    };
    assert.equal(await isTestedAlready({ read, repo: REPO, commit: COMMIT, log: quiet }), false);
  });
});

describe('the proofs of a release', () => {
  const clockOf = () => {
    let at = 0;
    const waits = [];
    return {
      now: () => at,
      wait: async ({ ms }) => {
        waits.push(ms);
        at += ms;
      },
      waits,
    };
  };

  const waitWith = async ({ github, clock = clockOf() }) => {
    const { missing } = await waitForProofs({
      read: github.read,
      repo: REPO,
      commit: COMMIT,
      proofs: PROOFS,
      log: quiet,
      ...clock,
    });
    return { lines: missing.map((proof) => proofLine({ proof })), waits: clock.waits };
  };

  it('come from the merge and from the pull request with the same tree', async () => {
    const [ci, rust] = greenRunsOf({ proofs: PROOFS });
    const runs = [ci, { ...rust, run: { ...rust.run, head_sha: 'merge', event: 'push' } }];
    assert.deepEqual(await waitWith({ github: githubOf({ runs }) }), { lines: [], waits: [] });
  });

  it('never come from a pull request with another tree', async () => {
    const runs = greenRunsOf({ proofs: PROOFS });
    const { lines } = await waitWith({ github: githubOf({ runs, tree: 'tree-2' }) });
    assert.equal(lines.length, PROOFS.length);
  });

  it('never come from a tag on a commit that is not on main', async () => {
    const own = greenRunsOf({ proofs: PROOFS, sha: 'merge' });
    const tested = own.map((entry) => ({ ...entry, run: { ...entry.run, event: 'push' } }));
    const onMain = await waitWith({ github: githubOf({ runs: tested, pulls: [] }) });
    assert.deepEqual(onMain.lines, []);
    const offMain = await waitWith({
      github: githubOf({ runs: tested, pulls: [], aheadOfMain: 2 }),
    });
    assert.equal(offMain.lines.length, PROOFS.length);
  });

  it('never come from a pull request run on the tagged commit: it tested a merge', async () => {
    const runs = greenRunsOf({ proofs: PROOFS, sha: 'merge' });
    const { lines } = await waitWith({ github: githubOf({ runs, pulls: [] }) });
    assert.equal(lines.length, PROOFS.length);
  });

  it('come from a run by hand on the tag', async () => {
    const runs = greenRunsOf({ proofs: PROOFS, sha: 'merge' }).map((entry) => ({
      ...entry,
      run: { ...entry.run, event: 'workflow_dispatch' },
    }));
    const { lines } = await waitWith({ github: githubOf({ runs, pulls: [] }) });
    assert.deepEqual(lines, []);
  });

  it('say which checks are not green without stopping for them', async () => {
    const readAdvisory = ({ github }) =>
      advisoryLines({ read: github.read, repo: REPO, commit: COMMIT });
    const red = await readAdvisory({ github: githubOf({}) });
    assert.equal(red.length, ADVISORY_PROOFS.length);
    assert.match(red[0], /^not green, and not needed: windows\.yml/);
    const green = githubOf({ runs: greenRunsOf({ proofs: ADVISORY_PROOFS }) });
    assert.deepEqual(await readAdvisory({ github: green }), []);
    const broken = {
      read: async () => {
        throw new Error('GitHub answered 502');
      },
    };
    assert.equal((await readAdvisory({ github: broken })).length, 1);
  });

  it('are waited for while their run goes on', async () => {
    const [ci, rust] = greenRunsOf({ proofs: PROOFS });
    const clock = clockOf();
    const going = { run: { ...rust.run, status: 'in_progress' }, jobs: [] };
    const isOver = () => clock.now() >= 10 * 60_000;
    const github = {
      read: ({ path }) => githubOf({ runs: isOver() ? [ci, rust] : [ci, going] }).read({ path }),
    };
    const { lines, waits } = await waitWith({ github, clock });
    assert.deepEqual(lines, []);
    assert.equal(waits.length, 10);
  });

  it('are refused when nothing is running after the first minutes', async () => {
    const [ci] = greenRunsOf({ proofs: PROOFS });
    const { lines, waits } = await waitWith({ github: githubOf({ runs: [ci] }) });
    assert.deepEqual(lines, ['rust.yml: rust (test)']);
    assert.equal(waits.length, 5);
  });

  it('are refused when a run never ends', async () => {
    const [ci, rust] = greenRunsOf({ proofs: PROOFS });
    const going = { run: { ...rust.run, status: 'queued' }, jobs: [] };
    const { lines, waits } = await waitWith({ github: githubOf({ runs: [ci, going] }) });
    assert.deepEqual(lines, ['rust.yml: rust (test)']);
    assert.equal(waits.length, 50);
  });
});

describe('the list of proofs', () => {
  const textOf = ({ workflow }) =>
    readFileSync(join(ROOT, '.github', 'workflows', workflow), 'utf8');

  const jobBlocksOf = ({ text }) =>
    text
      .slice(text.indexOf('\njobs:\n'))
      .split(/^(?= {2}[a-z][a-z0-9-]*:\s*$)/m)
      .slice(1);

  const namePatternOf = ({ block }) => {
    const id = /^ {2}([a-z][a-z0-9-]*):/.exec(block)?.[1] ?? '';
    const name = /^ {4}name: (.+)$/m.exec(block)?.[1] ?? id;
    const escaped = name
      .split(/\$\{\{[^}]*\}\}/)
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*');
    return new RegExp(`^${escaped}$`);
  };

  const ALL_PROOFS = [...RELEASE_PROOFS, ...ADVISORY_PROOFS];

  const jobOf = ({ proof }) =>
    jobBlocksOf({ text: textOf(proof) }).find((candidate) =>
      namePatternOf({ block: candidate }).test(proof.job),
    );

  it('names a job and a step that the workflow has', () => {
    for (const proof of ALL_PROOFS) {
      const block = jobOf({ proof });
      assert.ok(block, `${proof.workflow} has no job ${proof.job}`);
      assert.ok(block.includes(`- name: ${proof.step}\n`), `no step ${proofLine({ proof })}`);
    }
  });

  it('has no job and no step that may fail and still look green', () => {
    for (const proof of ALL_PROOFS) {
      const block = jobOf({ proof });
      const steps = block.split(/^(?= {6}- )/m);
      const step = steps.find((candidate) => candidate.includes(`- name: ${proof.step}\n`));
      for (const part of [steps[0], step]) {
        assert.doesNotMatch(part, /continue-on-error:/, proofLine({ proof }));
      }
    }
  });

  it('stops no release for Windows, which joins when it can', () => {
    assert.ok(RELEASE_PROOFS.every(({ workflow }) => workflow !== 'windows.yml'));
    assert.ok(ADVISORY_PROOFS.every(({ workflow }) => workflow === 'windows.yml'));
  });

  it('can be made good by hand on the tag', () => {
    for (const workflow of new Set(RELEASE_PROOFS.map((proof) => proof.workflow))) {
      assert.match(textOf({ workflow }), /^ {2}workflow_dispatch:/m, workflow);
    }
  });

  it('covers every workflow that tests, a new one too', () => {
    const notATest = new Set([
      'db-migration-label.yml',
      'homebrew.yml',
      'issue-type-label.yml',
      'release-cache.yml',
      'release.yml',
      'vercel.yml',
    ]);
    const proven = new Set(ALL_PROOFS.map(({ workflow }) => workflow));
    const files = readdirSync(join(ROOT, '.github', 'workflows')).filter((file) =>
      file.endsWith('.yml'),
    );
    assert.deepEqual(
      files.filter((file) => !proven.has(file) && !notATest.has(file)),
      [],
    );
  });
});

describe('rerunLines', () => {
  it('runs each missing workflow once, on the tag, since main may have moved on', () => {
    const missing = [...PROOFS, { workflow: 'ci.yml', job: 'checks', step: 'build' }];
    assert.deepEqual(rerunLines({ missing, tag: 'v0.78.0' }), [
      'gh workflow run ci.yml --ref v0.78.0',
      'gh workflow run rust.yml --ref v0.78.0',
    ]);
  });
});

describe('what GitHub calls a workflow', () => {
  it('is its file, with or without a ref, and nothing for a generated one', () => {
    assert.equal(workflowFileOf({ path: '.github/workflows/ci.yml' }), 'ci.yml');
    assert.equal(workflowFileOf({ path: '.github/workflows/ci.yml@main' }), 'ci.yml');
    assert.equal(workflowFileOf({ path: '.github/workflows/ci.yml@refs/tags/v0.78.0' }), 'ci.yml');
    assert.equal(workflowFileOf({ path: 'dynamic/github-code-scanning/codeql' }), null);
  });
});

describe('readerOf', () => {
  it('asks again after a bad answer, and gives up after the third', async () => {
    let asked = 0;
    const read = readerOf({
      token: 't',
      wait: async () => undefined,
      request: async () => {
        asked += 1;
        return { ok: false, status: 502 };
      },
    });
    await assert.rejects(() => read({ path: 'repos/acme/ledger-core' }), /502/);
    assert.equal(asked, 3);
  });
});
