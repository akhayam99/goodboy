import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { evaluateGate } from './ci-gate.mjs';

const needs = ({
  changes = 'success',
  tests = 'true',
  checks = 'success',
  lint = 'success',
  desktop = 'success',
  packages = 'success',
  a11yWanted = 'true',
  a11y = 'success',
}) => ({
  changes: { result: changes, outputs: { tests, a11y: a11yWanted } },
  checks: { result: checks, outputs: {} },
  lint: { result: lint, outputs: {} },
  'test-desktop': { result: desktop, outputs: {} },
  'test-packages': { result: packages, outputs: {} },
  'test-a11y': { result: a11y, outputs: {} },
});

describe('evaluateGate', () => {
  it('is green when every job succeeded', () => {
    assert.equal(evaluateGate({ needs: needs({}) }).isGreen, true);
  });

  it('is red when changes failed, even if the rest look fine', () => {
    const result = evaluateGate({
      needs: needs({
        changes: 'failure',
        desktop: 'skipped',
        packages: 'skipped',
        tests: '',
      }),
    });
    assert.equal(result.isGreen, false);
  });

  it('lets a11y be skipped only when changes did not want it', () => {
    const skipped = { a11y: 'skipped' };
    assert.equal(evaluateGate({ needs: needs({ ...skipped, a11yWanted: 'false' }) }).isGreen, true);
    assert.equal(evaluateGate({ needs: needs(skipped) }).isGreen, false);
    assert.equal(
      evaluateGate({ needs: needs({ a11yWanted: 'false', desktop: 'skipped' }) }).isGreen,
      false,
    );
  });

  it('is red when the lint failed or was skipped', () => {
    assert.equal(evaluateGate({ needs: needs({ lint: 'failure' }) }).isGreen, false);
    assert.equal(
      evaluateGate({ needs: needs({ lint: 'skipped', tests: 'false' }) }).isGreen,
      false,
    );
  });

  it('is red when one shard failed', () => {
    const result = evaluateGate({ needs: needs({ desktop: 'failure' }) });
    assert.equal(result.isGreen, false);
    assert.match(result.failures.join(' '), /test-desktop: failure/);
  });

  it('is red when the run was cancelled', () => {
    assert.equal(
      evaluateGate({ needs: needs({ desktop: 'cancelled', packages: 'cancelled' }) }).isGreen,
      false,
    );
    assert.equal(evaluateGate({ needs: needs({ changes: 'cancelled' }) }).isGreen, false);
  });

  it('is green on a docs-only change, where the tests are skipped by changes', () => {
    const result = evaluateGate({
      needs: needs({ tests: 'false', desktop: 'skipped', packages: 'skipped' }),
    });
    assert.equal(result.isGreen, true);
  });

  it('is red when a test job is skipped although changes wanted the tests', () => {
    assert.equal(
      evaluateGate({ needs: needs({ tests: 'true', desktop: 'skipped' }) }).isGreen,
      false,
    );
    assert.equal(
      evaluateGate({ needs: needs({ tests: 'true', packages: 'skipped' }) }).isGreen,
      false,
    );
  });

  it('is red when checks is skipped, whatever changes decided', () => {
    assert.equal(
      evaluateGate({
        needs: needs({
          tests: 'false',
          checks: 'skipped',
          desktop: 'skipped',
          packages: 'skipped',
        }),
      }).isGreen,
      false,
    );
  });

  it('is red on a docs-only change when checks failed', () => {
    assert.equal(
      evaluateGate({
        needs: needs({
          tests: 'false',
          checks: 'failure',
          desktop: 'skipped',
          packages: 'skipped',
        }),
      }).isGreen,
      false,
    );
  });

  it('is red when a required job is missing from needs', () => {
    const partial = needs({});
    delete partial['test-packages'];
    assert.equal(evaluateGate({ needs: partial }).isGreen, false);
  });
});

describe('evaluateGate over every needs key', () => {
  it('is red when changes gave no tests output and the test jobs were skipped', () => {
    const missing = needs({ desktop: 'skipped', packages: 'skipped' });
    delete missing.changes.outputs.tests;
    assert.equal(evaluateGate({ needs: missing }).isGreen, false);
    assert.equal(
      evaluateGate({
        needs: needs({ tests: '', desktop: 'skipped', packages: 'skipped' }),
      }).isGreen,
      false,
    );
  });

  it('judges a job that is not in the required list too', () => {
    const extra = { ...needs({}), audit: { result: 'failure', outputs: {} } };
    const result = evaluateGate({ needs: extra });
    assert.equal(result.isGreen, false);
    assert.match(result.failures.join(' '), /audit: failure/);
  });

  it('never accepts a skipped job that is not a test job', () => {
    const extra = {
      ...needs({ tests: 'false', desktop: 'skipped', packages: 'skipped' }),
      audit: { result: 'skipped', outputs: {} },
    };
    assert.equal(evaluateGate({ needs: extra }).isGreen, false);
  });
});

describe('ci.yml gate', () => {
  const workflow = readFileSync(
    resolve(dirname(fileURLToPath(import.meta.url)), '..', '.github', 'workflows', 'ci.yml'),
    'utf8',
  );
  const jobsBlock = workflow.slice(workflow.indexOf('\njobs:\n'));
  const jobIds = [...jobsBlock.matchAll(/^ {2}([a-z][a-z0-9-]*):\s*$/gm)].map((match) => match[1]);
  const gateBlock = jobsBlock.slice(jobsBlock.indexOf('\n  gate:\n'));
  const gateNeeds = gateBlock
    .match(/^ {4}needs:\s*\[([^\]]*)\]/m)?.[1]
    .split(',')
    .map((id) => id.trim());

  it('needs every other job of the workflow', () => {
    assert.ok(gateNeeds, 'gate has a needs list');
    assert.deepEqual([...gateNeeds].sort(), jobIds.filter((id) => id !== 'gate').sort());
  });

  it('runs always, under the required check name', () => {
    assert.match(gateBlock, /^ {4}if: always\(\)\s*$/m);
    assert.match(gateBlock, /^ {4}name: lint \+ typecheck \+ test \+ build\s*$/m);
  });

  const stepBlockOf = ({ name }) => {
    const start = workflow.indexOf(`      - name: ${name}\n`);
    assert.ok(start >= 0, `ci.yml has the step ${name}`);
    const next = workflow.indexOf('\n      - name: ', start + 1);
    return workflow.slice(start, next < 0 ? undefined : next);
  };

  for (const { name, script } of [
    { name: 'baselines only fall', script: 'check:baselines' },
    { name: 'names lock moves with the names', script: 'check:names-lock' },
  ]) {
    it(`compares ${script} with the pull request base`, () => {
      const block = stepBlockOf({ name });
      assert.match(block, /^ {10}BASE: \$\{\{ github\.base_ref \}\}$/m);
      assert.match(block, /base="\$\{BASE:-main\}"/);
      assert.match(
        block,
        /git fetch --no-tags --depth=1 origin "\+\$base:refs\/remotes\/origin\/\$base"/,
      );
      assert.match(block, new RegExp(`pnpm run ${script} --base "origin/\\$base"`));
      assert.doesNotMatch(block, /origin\/main/);
    });
  }
});

describe('required contexts in CONVENTIONS.md', () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const workflowDirectory = resolve(root, '.github', 'workflows');
  const conventions = readFileSync(resolve(root, 'CONVENTIONS.md'), 'utf8');
  const section = conventions.slice(conventions.indexOf('### Required contexts'));
  const rows = [
    ...section.matchAll(/^\| `([^`]+)`\s*\| `([a-z-]+\.yml)`\s*\| (required|advisory)\s*\|/gm),
  ].map((match) => ({ context: match[1], file: match[2], kind: match[3] }));
  const workflowFiles = readdirSync(workflowDirectory).filter((file) => file.endsWith('.yml'));
  const pullRequestFiles = workflowFiles.filter((file) =>
    /^ {2}pull_request(?:_target)?:/m.test(readFileSync(resolve(workflowDirectory, file), 'utf8')),
  );

  it('lists every workflow that runs on a pull request', () => {
    const listed = new Set(rows.map((row) => row.file));
    assert.deepEqual(
      pullRequestFiles.filter((file) => !listed.has(file)),
      [],
    );
  });

  it('names only workflows and jobs that exist', () => {
    assert.ok(rows.length > 0, 'the table has rows');
    for (const { context, file } of rows) {
      assert.ok(workflowFiles.includes(file), `${file} is not a workflow`);
      const text = readFileSync(resolve(workflowDirectory, file), 'utf8');
      const isJobName = text.includes(`    name: ${context}\n`);
      const isJobId = new RegExp(`^ {2}${context}:\\s*$`, 'm').test(text);
      assert.ok(isJobName || isJobId, `${file} has no job ${context}`);
    }
  });

  it('keeps rust next to the gate as required, and nothing else', () => {
    const required = rows.filter((row) => row.kind === 'required').map((row) => row.file);
    assert.deepEqual(required.sort(), ['ci.yml', 'rust.yml']);
  });

  it('lists a workflow once', () => {
    const files = rows.map((row) => row.file);
    assert.equal(new Set(files).size, files.length);
  });
});
