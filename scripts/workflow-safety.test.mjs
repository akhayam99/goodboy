import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PINNED = /^[\w.-]+\/[\w./-]+@[0-9a-f]{40} # \S+$/;

const yamlFilesIn = ({ folder }) =>
  readdirSync(join(root, folder), { recursive: true })
    .map((name) => join(folder, String(name)))
    .filter((path) => path.endsWith('.yml'));

const sources = [
  ...yamlFilesIn({ folder: '.github/workflows' }),
  ...yamlFilesIn({ folder: '.github/actions' }),
].map((path) => ({ path, text: readFileSync(join(root, path), 'utf8') }));

describe('workflow actions', () => {
  it('pins every outside action to a full commit with its version', () => {
    const loose = sources.flatMap(({ path, text }) =>
      [...text.matchAll(/^\s*(?:- )?uses: (.+)$/gm)]
        .map(([, target]) => target.trim())
        .filter((target) => !target.startsWith('./') && !PINNED.test(target))
        .map((target) => `${path}: ${target}`),
    );
    assert.deepEqual(loose, []);
  });
});

describe('checkout', () => {
  it('leaves no token on disk, except for the tap that is pushed', () => {
    const kept = sources.flatMap(({ path, text }) =>
      text
        .split(/^ {6}- /m)
        .filter((step) => step.includes('uses: actions/checkout@'))
        .filter((step) => !/^ {10}persist-credentials: false$/m.test(step))
        .map((step) => `${path}: ${step.match(/^name: (.+)$/m)?.[1]}`),
    );
    assert.deepEqual(kept, ['.github/workflows/homebrew.yml: checkout tap']);
  });
});

describe('the Vercel token', () => {
  const { text } = sources.find(({ path }) => path.endsWith('vercel.yml'));
  const [head, ...steps] = text.split(/^ {6}- /m);

  it('is given to steps that talk to Vercel, never to the job or the build', () => {
    assert.doesNotMatch(head, /VERCEL_TOKEN/);
    const holders = steps
      .filter((step) => /^ +VERCEL_TOKEN: /m.test(step))
      .map((step) => step.match(/^name: (.+)$/m)?.[1]);
    assert.deepEqual(holders, ['last production deploy', 'pull settings', 'deploy']);
  });

  it('is never next to a script of the repository', () => {
    const mixed = steps.filter(
      (step) => /^ +VERCEL_TOKEN: /m.test(step) && step.includes('matrix.decision'),
    );
    assert.deepEqual(mixed, []);
  });
});

describe('the Windows tests', () => {
  const { text } = sources.find(({ path }) => path.endsWith('/windows.yml'));
  const parts = [...text.matchAll(/^ {12}tests: '([^']+)'$/gm)].map(([, tests]) => {
    const words = tests.split(' ');
    const skipped = words.filter((_, index) => words[index - 1] === '--skip');
    const wanted = words.filter((word) => word !== '--skip' && !skipped.includes(word));
    return { wanted, skipped };
  });
  const isRun = ({ name, part }) =>
    (part.wanted.length === 0 || part.wanted.some((word) => name.includes(word))) &&
    !part.skipped.some((word) => name.includes(word));

  it('run each test in one part, whatever its module is called', () => {
    assert.equal(parts.length, 3);
    for (const name of [
      'worktree::base::tests::a',
      'history::run::tests::b',
      'history::worktree::tests::c',
      'bootstrap::tests::d',
      'every_host_the_app_may_call_is_listed',
    ]) {
      assert.equal(parts.filter((part) => isRun({ name, part })).length, 1, name);
    }
  });
});

const jobBlocksOf = ({ text }) =>
  text
    .slice(text.indexOf('\njobs:\n') + '\njobs:\n'.length)
    .split(/^(?= {2}[a-z][a-z0-9-]*:\s*$)/m)
    .filter((block) => block.trim() !== '')
    .map((block) => ({ id: block.match(/^ {2}([a-z][a-z0-9-]*):/)?.[1], block }));

const pullRequestWorkflows = sources.filter(({ text }) => /^ {2}pull_request:/m.test(text));

describe('a workflow that runs the code of a pull request', () => {
  it('writes only from a job that runs on main or at night', () => {
    const open = pullRequestWorkflows.flatMap(({ path, text }) =>
      jobBlocksOf({ text })
        .filter(({ block }) => /^ +[a-z-]+: write$/m.test(block))
        .filter(({ block }) => !/^ {4}if: .*github\.event_name == '(?:schedule|push)'/m.test(block))
        .map(({ id }) => `${path}: ${id}`),
    );
    assert.deepEqual(open, []);
    assert.ok(pullRequestWorkflows.length > 0);
  });

  it('starts from read-only rights', () => {
    const loose = pullRequestWorkflows
      .filter(({ text }) => !/^permissions:\n {2}contents: read\n(?! )/m.test(text))
      .map(({ path }) => path);
    assert.deepEqual(loose, []);
  });
});

describe('the Windows tests', () => {
  const { text } = sources.find(({ path }) => path.endsWith('/windows.yml'));
  const parts = [...text.matchAll(/^ {12}tests: '([^']+)'$/gm)].map(([, tests]) => {
    const words = tests.split(' ');
    const skipped = words.filter((_, index) => words[index - 1] === '--skip');
    const wanted = words.filter((word) => word !== '--skip' && !skipped.includes(word));
    return { wanted, skipped };
  });
  const isRun = ({ name, part }) =>
    (part.wanted.length === 0 || part.wanted.some((word) => name.includes(word))) &&
    !part.skipped.some((word) => name.includes(word));

  it('run each test in one part, whatever its module is called', () => {
    assert.equal(parts.length, 3);
    for (const name of [
      'worktree::base::tests::a',
      'history::run::tests::b',
      'history::worktree::tests::c',
      'bootstrap::tests::d',
      'every_host_the_app_may_call_is_listed',
    ]) {
      assert.equal(parts.filter((part) => isRun({ name, part })).length, 1, name);
    }
  });
});

describe('a cache', () => {
  const stepsOf = ({ text }) => text.split(/^ {4,6}- /m).slice(1);
  const isWriter = ({ step }) => /^\s*uses: actions\/cache(?:\/save)?@/m.test(step);

  it('is written by main only, so a pull request can never fill one that main reads', () => {
    const open = sources
      .filter(({ text }) => /^ {2}(?:pull_request|workflow_dispatch):|^runs:/m.test(text))
      .flatMap(({ path, text }) =>
        stepsOf({ text })
          .filter((step) => isWriter({ step }))
          .filter((step) => !/^\s*if: .*github\.ref == 'refs\/heads\/main'/m.test(step))
          .map((step) => `${path}: ${step.split('\n')[0]}`),
      );
    assert.deepEqual(open, []);
  });

  it('is only read by a release, never written from a tag', () => {
    const { text } = sources.find(({ path }) => path.endsWith('/release.yml'));
    assert.deepEqual(
      stepsOf({ text }).filter((step) => isWriter({ step })),
      [],
    );
  });

  it('of cargo is named by one action, so a reader asks for what main saved', () => {
    const own = sources
      .filter(({ text }) => /cargo-(?:release|debug|check)-/.test(text))
      .filter(({ text }) => !text.includes('uses: ./.github/actions/cargo-key'))
      .map(({ path }) => path);
    assert.deepEqual(own, []);
    assert.ok(
      sources.every(({ text }) => !text.includes("hashFiles('apps/desktop/src-tauri/Cargo.lock")),
    );
  });
});

describe('a release', () => {
  const { text } = sources.find(({ path }) => path.endsWith('/release.yml'));
  const jobs = jobBlocksOf({ text });
  const needsOf = ({ block }) =>
    (block.match(/^ {4}needs: \[?([^\]\n]*)\]?$/m)?.[1] ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter((id) => id !== '');

  const waitsForProof = ({ id }) => {
    const job = jobs.find((candidate) => candidate.id === id);
    return needsOf(job).some((need) => need === 'proof' || waitsForProof({ id: need }));
  };

  it('builds nothing before every check is proved green on its tree', () => {
    const early = jobs.filter(({ id }) => id !== 'proof' && !waitsForProof({ id }));
    assert.deepEqual(
      early.map(({ id }) => id),
      [],
    );
  });

  it('proves it with a token that reads and writes nothing', () => {
    const { block } = jobs.find(({ id }) => id === 'proof');
    assert.doesNotMatch(block, /: write|secrets\.|continue-on-error/);
  });
});

describe('the key of a cached helper', () => {
  const HELPERS = 'apps/desktop/src-tauri/helpers';
  const NOT_BUILT = ['.gitignore', 'DEPENDENCIES.md', 'examples/', 'tests/'];
  const SHARED = [`${HELPERS}/build-release.sh`, 'rust-toolchain.toml'];

  const keysOf = ({ crate }) =>
    sources.flatMap(({ path, text }) =>
      [...text.matchAll(/goodboy-([a-z]+)-[^\n]*?hashFiles\(([^)]*)\)/g)]
        .filter(([, name]) => name === crate)
        .map(([, , files]) => ({
          path,
          patterns: [...files.matchAll(/'([^']+)'/g)].map(([, pattern]) => pattern),
        })),
    );

  const isCovered = ({ file, patterns }) =>
    patterns.some((pattern) =>
      pattern.endsWith('**') ? file.startsWith(pattern.slice(0, -2)) : file === pattern,
    );

  for (const crate of ['transcribe', 'speak']) {
    it(`moves with every file that ${crate} is built from, wherever it is written`, () => {
      const folder = `${HELPERS}/${crate}/`;
      const built = execFileSync('git', ['ls-files', folder], { cwd: root, encoding: 'utf8' })
        .split('\n')
        .filter((file) => file !== '')
        .filter((file) => !NOT_BUILT.some((start) => file.slice(folder.length).startsWith(start)));
      assert.ok(built.some((file) => file.startsWith(`${folder}src/`)));
      const keys = keysOf({ crate });
      assert.ok(keys.length >= 2, `${crate} has its key in the action and in the lookup`);
      for (const { path, patterns } of keys) {
        assert.deepEqual(
          [...built, ...SHARED].filter((file) => !isCovered({ file, patterns })),
          [],
          path,
        );
      }
    });
  }
});
